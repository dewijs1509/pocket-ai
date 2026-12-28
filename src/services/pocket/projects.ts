import type {
  FileChange,
  ProjectCheckError,
  ProjectCheckResult,
  ProjectCheckpoint,
  ProjectFileNode,
  ProjectSearchHit,
} from './types';
import {
  normalizeRelativePath,
  resolveWithin,
  sanitizeFileSegment,
} from './storage';
import {simpleHash} from '../../utils/pocketFormat';

/**
 * Project filesystem for the POCKET developer workspace.
 *
 * Projects live in the app's private Documents folder. Every public method
 * resolves its path through `resolveWithin`, so a path with `..` or an absolute
 * path cannot reach files outside the project. Checkpoints are full copies of
 * the project tree stored outside the project folder.
 */

export interface ProjectFsDirEntry {
  name: string;
  path: string;
  isFile(): boolean;
  isDirectory(): boolean;
}

export interface ProjectFsStat {
  size: number;
  isFile(): boolean;
  isDirectory(): boolean;
}

export interface ProjectFs {
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  readFile(path: string, encoding?: string): Promise<string>;
  writeFile(path: string, content: string, encoding?: string): Promise<void>;
  unlink(path: string): Promise<void>;
  readDir(path: string): Promise<ProjectFsDirEntry[]>;
  stat(path: string): Promise<ProjectFsStat>;
}

export interface ProjectServiceOptions {
  projectsRoot: string;
  checkpointsRoot: string;
  now?: () => number;
}

const MAX_READ_BYTES = 512 * 1024;
const MAX_TREE_FILES = 1500;
const MAX_SEARCH_MATCHES = 80;

export function languageFromFilename(name: string): string {
  const ext = name.includes('.')
    ? name.slice(name.lastIndexOf('.') + 1).toLowerCase()
    : '';
  const map: Record<string, string> = {
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    json: 'json',
    md: 'markdown',
    markdown: 'markdown',
    py: 'python',
    kt: 'kotlin',
    kts: 'kotlin',
    swift: 'swift',
    java: 'java',
    c: 'c',
    h: 'c',
    cpp: 'cpp',
    hpp: 'cpp',
    cs: 'csharp',
    go: 'go',
    rs: 'rust',
    rb: 'ruby',
    php: 'php',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'css',
    sh: 'shell',
    yml: 'yaml',
    yaml: 'yaml',
    xml: 'xml',
    txt: 'text',
  };
  return map[ext] ?? 'text';
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Transform the most common ESM forms so `new Function` can parse them. */
export function transformEsmForSyntaxCheck(source: string): string {
  return source
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+default\s+/gm, 'module.exports = ')
    .replace(/^\s*export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '')
    .replace(/^\s*export\s*\{[^}]*\}\s*(?:from\s+['"][^'"]+['"])?;?\s*$/gm, '');
}

/** Compile-only JavaScript syntax check. Does not execute the code. */
export function checkJavaScriptSyntax(source: string): string | null {
  try {
    // eslint-disable-next-line no-new-func
    new Function(transformEsmForSyntaxCheck(source));
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function splitLines(value: string): string[] {
  if (value.length === 0) {
    return [];
  }
  return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

/** Simple line-based unified-style diff; falls back to a coarse diff for huge files. */
export function createUnifiedDiff(
  path: string,
  before: string,
  after: string,
): string {
  if (before === after) {
    return '';
  }
  const oldLines = splitLines(before);
  const newLines = splitLines(after);
  const maxCells = 250 * 250;
  const header = `--- a/${path}\n+++ b/${path}\n`;

  if (oldLines.length * newLines.length > maxCells) {
    return `${header}@@ volledige wijziging (${oldLines.length} → ${newLines.length} regels) @@\n${after}`;
  }

  const rows = oldLines.length + 1;
  const cols = newLines.length + 1;
  const table = new Uint16Array(rows * cols);
  for (let i = oldLines.length - 1; i >= 0; i -= 1) {
    for (let j = newLines.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] =
        oldLines[i] === newLines[j]
          ? table[(i + 1) * cols + j + 1] + 1
          : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }

  const output: string[] = [header.trimEnd()];
  let i = 0;
  let j = 0;
  let oldLine = 1;
  let newLine = 1;
  let hunkLines = 0;
  const flushHunkHeader = () => {
    if (hunkLines === 0) {
      return;
    }
    // Insert a hunk header before the lines accumulated in this hunk. Keeping
    // one hunk per contiguous change block is enough for the mobile viewer.
    hunkLines = 0;
  };
  void flushHunkHeader;

  const pushHunkStart = () => {
    output.push(`@@ -${oldLine} +${newLine} @@`);
  };

  let inHunk = false;
  const ensureHunk = () => {
    if (!inHunk) {
      pushHunkStart();
      inHunk = true;
    }
  };

  while (i < oldLines.length || j < newLines.length) {
    if (
      i < oldLines.length &&
      j < newLines.length &&
      oldLines[i] === newLines[j]
    ) {
      // Group nearby changes into one hunk with up to two context lines.
      if (inHunk) {
        output.push(` ${oldLines[i]}`);
        hunkLines += 1;
        if (hunkLines >= 4) {
          inHunk = false;
          hunkLines = 0;
        }
      }
      i += 1;
      j += 1;
      oldLine += 1;
      newLine += 1;
      continue;
    }
    ensureHunk();
    const canDelete = i < oldLines.length;
    const canAdd = j < newLines.length;
    if (
      canDelete &&
      (!canAdd || table[(i + 1) * cols + j] >= table[i * cols + j + 1])
    ) {
      output.push(`-${oldLines[i]}`);
      i += 1;
      oldLine += 1;
    } else {
      output.push(`+${newLines[j]}`);
      j += 1;
      newLine += 1;
    }
    hunkLines += 1;
  }

  return output.join('\n');
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export interface ProjectService {
  ensureProject(projectId: string): Promise<void>;
  projectDir(projectId: string): string;
  listFiles(
    projectId: string,
    relativeDir?: string,
  ): Promise<ProjectFileNode[]>;
  readFile(projectId: string, relativePath: string): Promise<string>;
  writeFile(
    projectId: string,
    relativePath: string,
    content: string,
  ): Promise<FileChange>;
  deleteFile(projectId: string, relativePath: string): Promise<void>;
  search(projectId: string, query: string): Promise<ProjectSearchHit[]>;
  createCheckpoint(
    projectId: string,
    label: string,
  ): Promise<ProjectCheckpoint>;
  listCheckpoints(projectId: string): Promise<ProjectCheckpoint[]>;
  restoreCheckpoint(projectId: string, checkpointId: string): Promise<void>;
  runChecks(projectId: string): Promise<ProjectCheckResult>;
  getStats(projectId: string): Promise<{files: number; bytes: number}>;
  removeProject(projectId: string): Promise<void>;
}

export function createProjectService(
  fs: ProjectFs,
  options: ProjectServiceOptions,
): ProjectService {
  const now = options.now ?? (() => Date.now());

  const safeProject = (projectId: string) => {
    const safe = sanitizeFileSegment(projectId, 'project');
    if (!safe || safe !== projectId) {
      throw new Error('Ongeldig project-id.');
    }
    return safe;
  };

  const projectDir = (projectId: string) =>
    resolveWithin(options.projectsRoot, safeProject(projectId));

  const ensureDir = async (path: string) => {
    if (!(await fs.exists(path))) {
      await fs.mkdir(path);
    }
  };

  const ensureProject = async (projectId: string) => {
    await ensureDir(options.projectsRoot);
    await ensureDir(projectDir(projectId));
  };

  const resolveFile = (projectId: string, relativePath: string) => {
    const normalized = normalizeRelativePath(relativePath);
    if (!normalized) {
      throw new Error('Bestandspad is leeg.');
    }
    if (normalized === '.git' || normalized.startsWith('.git/')) {
      throw new Error(
        'De .git-map is voorbehouden aan Git en niet toegankelijk voor projectbewerkingen.',
      );
    }
    return {
      relative: normalized,
      absolute: resolveWithin(projectDir(projectId), normalized),
    };
  };

  const walk = async (
    dir: string,
    relBase: string,
    output: Array<{absolute: string; relative: string}>,
    depth = 0,
  ): Promise<void> => {
    if (depth > 12 || output.length >= MAX_TREE_FILES) {
      return;
    }
    let entries: ProjectFsDirEntry[] = [];
    try {
      entries = await fs.readDir(dir);
    } catch {
      return;
    }
    const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of sorted) {
      if (
        entry.name === '.DS_Store' ||
        entry.name === 'Thumbs.db' ||
        entry.name === '.git'
      ) {
        continue;
      }
      const relative = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(entry.path, relative, output, depth + 1);
      } else if (entry.isFile()) {
        output.push({absolute: entry.path, relative});
      }
      if (output.length >= MAX_TREE_FILES) {
        return;
      }
    }
  };

  const listFiles = async (
    projectId: string,
    relativeDir = '',
  ): Promise<ProjectFileNode[]> => {
    await ensureProject(projectId);
    const baseRel = normalizeRelativePath(relativeDir);
    const startDir = baseRel
      ? resolveWithin(projectDir(projectId), baseRel)
      : projectDir(projectId);
    let entries: ProjectFsDirEntry[] = [];
    try {
      entries = await fs.readDir(startDir);
    } catch {
      return [];
    }
    const nodes: ProjectFileNode[] = [];
    for (const entry of [...entries].sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) {
        return a.isDirectory() ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    })) {
      if (
        entry.name === '.DS_Store' ||
        entry.name === 'Thumbs.db' ||
        entry.name === '.git'
      ) {
        continue;
      }
      const relative = baseRel ? `${baseRel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: relative,
          type: 'directory',
          children: await listFiles(projectId, relative),
        });
      } else if (entry.isFile()) {
        let size: number | undefined;
        try {
          size = (await fs.stat(entry.path)).size;
        } catch {
          size = undefined;
        }
        nodes.push({name: entry.name, path: relative, type: 'file', size});
      }
    }
    return nodes;
  };

  const readFile = async (
    projectId: string,
    relativePath: string,
  ): Promise<string> => {
    await ensureProject(projectId);
    const {absolute} = resolveFile(projectId, relativePath);
    const info = await fs.stat(absolute);
    if (!info.isFile()) {
      throw new Error('Dit pad is geen bestand.');
    }
    if (info.size > MAX_READ_BYTES) {
      throw new Error(
        `Bestand is groter dan ${Math.round(MAX_READ_BYTES / 1024)} KB en kan niet in de editor worden geopend.`,
      );
    }
    return fs.readFile(absolute, 'utf8');
  };

  const writeFile = async (
    projectId: string,
    relativePath: string,
    content: string,
  ): Promise<FileChange> => {
    await ensureProject(projectId);
    const {relative, absolute} = resolveFile(projectId, relativePath);
    let before = '';
    let existed = false;
    try {
      existed = await fs.exists(absolute);
      if (existed) {
        before = await fs.readFile(absolute, 'utf8');
      }
    } catch {
      existed = false;
    }
    if (!existed) {
      const parent = absolute.slice(0, absolute.lastIndexOf('/'));
      if (parent && parent !== projectDir(projectId)) {
        await ensureDir(parent);
      }
    }
    await fs.writeFile(absolute, content, 'utf8');
    return {
      path: relative,
      kind: !existed ? 'created' : before === content ? 'unchanged' : 'updated',
      before,
      after: content,
      diff: createUnifiedDiff(relative, before, content),
    };
  };

  const removeEntry = async (absolute: string) => {
    const info = await fs.stat(absolute);
    if (info.isDirectory()) {
      const children = await fs.readDir(absolute);
      for (const child of children) {
        await removeEntry(child.path);
      }
      await fs.unlink(absolute);
    } else {
      await fs.unlink(absolute);
    }
  };

  const clearDirectory = async (dir: string, preserveGit = false) => {
    if (!(await fs.exists(dir))) {
      return;
    }
    const entries = await fs.readDir(dir);
    for (const entry of entries) {
      if (preserveGit && entry.name === '.git') {
        continue;
      }
      await removeEntry(entry.path);
    }
  };

  const deleteFile = async (
    projectId: string,
    relativePath: string,
  ): Promise<void> => {
    await ensureProject(projectId);
    const {absolute} = resolveFile(projectId, relativePath);
    if (!(await fs.exists(absolute))) {
      return;
    }
    await removeEntry(absolute);
  };

  const search = async (
    projectId: string,
    query: string,
  ): Promise<ProjectSearchHit[]> => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return [];
    }
    const files: Array<{absolute: string; relative: string}> = [];
    await walk(projectDir(projectId), '', files);
    const hits: ProjectSearchHit[] = [];
    for (const file of files) {
      if (hits.length >= MAX_SEARCH_MATCHES) {
        break;
      }
      let info: ProjectFsStat;
      try {
        info = await fs.stat(file.absolute);
        if (info.size > MAX_READ_BYTES) {
          continue;
        }
      } catch {
        continue;
      }
      let content: string;
      try {
        content = await fs.readFile(file.absolute, 'utf8');
      } catch {
        continue;
      }
      if (content.includes('\u0000')) {
        continue;
      }
      const lines = splitLines(content);
      for (let index = 0; index < lines.length; index += 1) {
        if (lines[index].toLowerCase().includes(needle)) {
          hits.push({
            path: file.relative,
            line: index + 1,
            text: lines[index].trim().slice(0, 240),
          });
          if (hits.length >= MAX_SEARCH_MATCHES) {
            break;
          }
        }
      }
    }
    return hits;
  };

  const checkpointDir = (projectId: string, checkpointId: string) =>
    resolveWithin(
      resolveWithin(options.checkpointsRoot, safeProject(projectId)),
      sanitizeFileSegment(checkpointId, 'checkpoint'),
    );

  const createCheckpoint = async (
    projectId: string,
    label: string,
  ): Promise<ProjectCheckpoint> => {
    await ensureProject(projectId);
    const timestamp = now();
    const id = `${timestamp}-${simpleHash(`${projectId}:${label}:${timestamp}`)}`;
    const dir = checkpointDir(projectId, id);
    const filesDir = `${dir}/files`;
    await ensureDir(options.checkpointsRoot);
    await ensureDir(
      resolveWithin(options.checkpointsRoot, safeProject(projectId)),
    );
    await ensureDir(dir);
    await ensureDir(filesDir);
    const files: Array<{absolute: string; relative: string}> = [];
    await walk(projectDir(projectId), '', files);
    for (const file of files) {
      const target = resolveWithin(filesDir, file.relative);
      const parent = target.slice(0, target.lastIndexOf('/'));
      await ensureDir(parent);
      const content = await fs.readFile(file.absolute, 'utf8');
      await fs.writeFile(target, content, 'utf8');
    }
    const checkpoint: ProjectCheckpoint = {
      id,
      projectId,
      label: label.trim() || 'Herstelpunt',
      createdAt: timestamp,
      fileCount: files.length,
    };
    await fs.writeFile(
      `${dir}/manifest.json`,
      JSON.stringify(checkpoint, null, 2),
      'utf8',
    );
    return checkpoint;
  };

  const listCheckpoints = async (
    projectId: string,
  ): Promise<ProjectCheckpoint[]> => {
    const base = resolveWithin(options.checkpointsRoot, safeProject(projectId));
    if (!(await fs.exists(base))) {
      return [];
    }
    let entries: ProjectFsDirEntry[] = [];
    try {
      entries = await fs.readDir(base);
    } catch {
      return [];
    }
    const checkpoints: ProjectCheckpoint[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      try {
        const raw = await fs.readFile(`${entry.path}/manifest.json`, 'utf8');
        const parsed = JSON.parse(raw) as ProjectCheckpoint;
        if (parsed && parsed.id) {
          checkpoints.push(parsed);
        }
      } catch {
        // Ignore an unreadable checkpoint; it cannot be restored safely.
      }
    }
    return checkpoints.sort((a, b) => b.createdAt - a.createdAt);
  };

  const restoreCheckpoint = async (
    projectId: string,
    checkpointId: string,
  ): Promise<void> => {
    await ensureProject(projectId);
    const filesDir = `${checkpointDir(projectId, checkpointId)}/files`;
    if (!(await fs.exists(filesDir))) {
      throw new Error('Herstelpunt niet gevonden.');
    }
    const snapshotFiles: Array<{absolute: string; relative: string}> = [];
    await walk(filesDir, '', snapshotFiles);
    // Keep the repository history when restoring project files; .git is not
    // part of checkpoints and must survive a restore.
    await clearDirectory(projectDir(projectId), true);
    for (const file of snapshotFiles) {
      const target = resolveWithin(projectDir(projectId), file.relative);
      const parent = target.slice(0, target.lastIndexOf('/'));
      await ensureDir(parent);
      const content = await fs.readFile(file.absolute, 'utf8');
      await fs.writeFile(target, content, 'utf8');
    }
  };

  const runChecks = async (projectId: string): Promise<ProjectCheckResult> => {
    const started = now();
    await ensureProject(projectId);
    const files: Array<{absolute: string; relative: string}> = [];
    await walk(projectDir(projectId), '', files);
    const errors: ProjectCheckError[] = [];
    let checked = 0;
    for (const file of files) {
      const ext = file.relative.toLowerCase().split('.').pop() ?? '';
      if (!['js', 'mjs', 'cjs', 'json'].includes(ext)) {
        continue;
      }
      let content: string;
      try {
        content = await fs.readFile(file.absolute, 'utf8');
      } catch (error) {
        errors.push({
          path: file.relative,
          message:
            error instanceof Error ? error.message : 'Kon bestand niet lezen.',
        });
        continue;
      }
      checked += 1;
      if (ext === 'json') {
        try {
          JSON.parse(content);
        } catch (error) {
          errors.push({
            path: file.relative,
            message: `JSON-fout: ${error instanceof Error ? error.message : String(error)}`,
          });
        }
      } else {
        const syntaxError = checkJavaScriptSyntax(content);
        if (syntaxError) {
          errors.push({
            path: file.relative,
            message: `JavaScript-syntax: ${syntaxError}`,
          });
        }
      }
    }
    const durationMs = Math.max(0, now() - started);
    const summary =
      checked === 0
        ? 'Geen controleerbare bestanden (.js/.mjs/.cjs/.json) gevonden.'
        : errors.length === 0
          ? `${checked} bestand(en) gecontroleerd: geen syntax- of JSON-fouten gevonden.`
          : `${checked} bestand(en) gecontroleerd: ${errors.length} fout(en) gevonden.`;
    return {ok: errors.length === 0, checked, errors, summary, durationMs};
  };

  const getStats = async (
    projectId: string,
  ): Promise<{files: number; bytes: number}> => {
    const files: Array<{absolute: string; relative: string}> = [];
    await walk(projectDir(projectId), '', files);
    let bytes = 0;
    for (const file of files) {
      try {
        bytes += (await fs.stat(file.absolute)).size;
      } catch {
        // Ignore files that disappeared during the scan.
      }
    }
    return {files: files.length, bytes};
  };

  const removeProject = async (projectId: string): Promise<void> => {
    const dir = projectDir(projectId);
    if (await fs.exists(dir)) {
      await removeEntry(dir);
    }
    const checkpoints = resolveWithin(
      options.checkpointsRoot,
      safeProject(projectId),
    );
    if (await fs.exists(checkpoints)) {
      await removeEntry(checkpoints);
    }
  };

  return {
    ensureProject,
    projectDir,
    listFiles,
    readFile,
    writeFile,
    deleteFile,
    search,
    createCheckpoint,
    listCheckpoints,
    restoreCheckpoint,
    runChecks,
    getStats,
    removeProject,
  };
}
