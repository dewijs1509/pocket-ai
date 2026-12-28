import {Buffer} from 'buffer';
import git from 'isomorphic-git';
import * as RNFS from '@dr.pogodin/react-native-fs';

import {createUnifiedDiff} from './projects';
import {getProjectsRoot, resolveWithin, sanitizeFileSegment} from './storage';

// Hermes/React Native has no global Node Buffer, but the isomorphic-git
// browser build reads `Buffer` from the global scope. Expose the polyfill
// before any Git call runs. (Without WebCrypto, isomorphic-git falls back to
// its bundled pure-JS SHA-1 implementation.)
const globalWithBuffer = globalThis as unknown as {
  Buffer?: typeof Buffer;
};
if (!globalWithBuffer.Buffer) {
  globalWithBuffer.Buffer = Buffer;
}

/**
 * Local Git integration for POCKET Developer Workspace.
 *
 * Uses isomorphic-git (pure JavaScript, MIT). All objects and refs live in the
 * project's own `.git` folder inside the app's private Documents directory.
 * There is no network transport: clone, fetch, pull and push are intentionally
 * not exposed, because the app must not send project data anywhere without an
 * explicit user action. Commits, branches, staging and diffs work offline.
 */

export type GitChangeStatus = 'untracked' | 'added' | 'modified' | 'deleted';

export interface GitChange {
  path: string;
  status: GitChangeStatus;
  /** Change is present in the index (ready to commit). */
  staged: boolean;
  /** Worktree differs from the index. */
  unstaged: boolean;
}

export interface GitStatus {
  initialized: boolean;
  branch: string | null;
  changes: GitChange[];
  dirty: boolean;
}

export interface GitCommit {
  oid: string;
  message: string;
  authorName: string;
  authorEmail: string;
  timestamp: number;
  parents: string[];
}

export interface GitBranchInfo {
  current: string | null;
  branches: string[];
}

export interface GitDiffResult {
  path: string;
  diff: string;
  oldText: string;
  newText: string;
  binary: boolean;
}

export interface GitService {
  isRepo(projectId: string): Promise<boolean>;
  init(projectId: string, defaultBranch?: string): Promise<void>;
  getStatus(projectId: string): Promise<GitStatus>;
  stage(projectId: string, filepath: string): Promise<void>;
  unstage(projectId: string, filepath: string): Promise<void>;
  stageAll(projectId: string): Promise<number>;
  commit(
    projectId: string,
    message: string,
    author?: {name?: string; email?: string},
  ): Promise<{oid: string; message: string}>;
  log(projectId: string, depth?: number): Promise<GitCommit[]>;
  branches(projectId: string): Promise<GitBranchInfo>;
  createBranch(projectId: string, name: string): Promise<void>;
  checkoutBranch(projectId: string, name: string): Promise<void>;
  diff(projectId: string, filepath: string): Promise<GitDiffResult>;
}

const DEFAULT_AUTHOR = {name: 'POCKET AI', email: 'pocket-ai@local'};
const MAX_DIFF_CHARS = 256 * 1024;

function gitError(message: string, code: string): Error & {code: string} {
  const error = new Error(message) as Error & {code: string};
  error.code = code;
  return error;
}

export function validateBranchName(raw: string): string {
  const name = raw.trim();
  if (!name) {
    throw new Error('Voer een branchnaam in.');
  }
  if (
    name.length > 100 ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name) ||
    name.endsWith('/') ||
    name.endsWith('.') ||
    name.includes('..') ||
    name.includes('//') ||
    name.endsWith('.lock') ||
    name === 'HEAD'
  ) {
    throw new Error(
      'Ongeldige branchnaam. Gebruik letters, cijfers, punt, streepje of slash; niet beginnen met een streepje en geen "..".',
    );
  }
  return name;
}

export function normalizeGitPath(relativePath: string): string {
  const clean = (relativePath || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .trim();
  if (!clean || clean.startsWith('/') || clean.split('/').includes('..')) {
    throw new Error('Ongeldig bestandspad voor Git.');
  }
  return clean;
}

export function mapStatusRow(
  row: [string, number, number, number],
): GitChange | null {
  const [path, head, workdir, stage] = row;
  if (head === 0 && workdir === 0 && stage === 0) {
    return null;
  }
  const staged = (head === 0 && stage !== 0) || (head === 1 && stage !== 1);
  const unstaged = workdir !== stage;
  if (!staged && !unstaged) {
    return null;
  }
  let status: GitChangeStatus;
  if (head === 0) {
    status = stage === 0 ? 'untracked' : 'added';
  } else if (workdir === 0 || (stage === 0 && workdir === 1)) {
    status = 'deleted';
  } else {
    status = 'modified';
  }
  return {path, status, staged, unstaged};
}

/**
 * Adapter from @dr.pogodin/react-native-fs to the Node-like promise filesystem
 * that isomorphic-git expects. Binary git objects are passed as Buffer using
 * base64 because RNFS reads and writes base64 for binary data.
 */
export function createRnfsGitFs(): any {
  const promises = {
    async readFile(path: string, options?: any): Promise<any> {
      const encoding =
        typeof options === 'string' ? options : options?.encoding;
      if (!(await RNFS.exists(path))) {
        throw gitError(`ENOENT: ${path}`, 'ENOENT');
      }
      if (encoding && encoding !== 'buffer' && encoding !== 'binary') {
        return RNFS.readFile(path, 'utf8');
      }
      const base64 = await RNFS.readFile(path, 'base64');
      return Buffer.from(base64, 'base64');
    },
    async writeFile(path: string, data: any, options?: any): Promise<void> {
      if (typeof data === 'string') {
        await RNFS.writeFile(path, data, 'utf8');
        return;
      }
      const encoding =
        typeof options === 'string' ? options : options?.encoding;
      if (encoding && encoding !== 'buffer' && encoding !== 'binary') {
        await RNFS.writeFile(path, String(data), encoding);
        return;
      }
      await RNFS.writeFile(
        path,
        Buffer.from(data as Uint8Array).toString('base64'),
        'base64',
      );
    },
    async unlink(path: string): Promise<void> {
      if (!(await RNFS.exists(path))) {
        throw gitError(`ENOENT: ${path}`, 'ENOENT');
      }
      await RNFS.unlink(path);
    },
    async readdir(path: string): Promise<string[]> {
      if (!(await RNFS.exists(path))) {
        throw gitError(`ENOENT: ${path}`, 'ENOENT');
      }
      const entries = await RNFS.readDir(path);
      return entries.map(entry => entry.name);
    },
    async mkdir(path: string): Promise<void> {
      if (await RNFS.exists(path)) {
        throw gitError(`EEXIST: ${path}`, 'EEXIST');
      }
      await RNFS.mkdir(path);
    },
    async rmdir(path: string): Promise<void> {
      if (!(await RNFS.exists(path))) {
        throw gitError(`ENOENT: ${path}`, 'ENOENT');
      }
      await RNFS.unlink(path);
    },
    async stat(path: string): Promise<any> {
      if (!(await RNFS.exists(path))) {
        throw gitError(`ENOENT: ${path}`, 'ENOENT');
      }
      const info: any = await RNFS.stat(path);
      const isDirectory = info.isDirectory();
      return {
        size: Number(info.size) || 0,
        mode:
          typeof info.mode === 'number' && info.mode > 0
            ? info.mode
            : isDirectory
              ? 0o040000
              : 0o100644,
        mtimeMs: info.mtime ? new Date(info.mtime).getTime() : Date.now(),
        ctimeMs: info.ctime ? new Date(info.ctime).getTime() : Date.now(),
        uid: 0,
        gid: 0,
        ino: 0,
        dev: 0,
        isFile: () => !isDirectory,
        isDirectory: () => isDirectory,
        isSymbolicLink: () => false,
      };
    },
    async lstat(path: string): Promise<any> {
      return promises.stat(path);
    },
    async readlink(path: string): Promise<never> {
      throw gitError(`EINVAL: ${path} is geen symbolische link`, 'EINVAL');
    },
    async symlink(): Promise<never> {
      throw gitError('Symbolische links worden niet ondersteund.', 'ENOSYS');
    },
  };
  return {promises};
}

function bufferToText(value: any): string {
  if (typeof value === 'string') {
    return value;
  }
  return Buffer.from(value).toString('utf8');
}

export function createGitService(
  fs: any,
  dirFor: (projectId: string) => string,
): GitService {
  const dirOf = (projectId: string) => {
    const safe = sanitizeFileSegment(projectId, 'project');
    if (!safe || safe !== projectId) {
      throw new Error('Ongeldig project-id voor Git.');
    }
    return dirFor(projectId);
  };

  const isRepo = async (projectId: string): Promise<boolean> => {
    const dir = dirOf(projectId);
    try {
      const stat = await fs.promises.stat(`${dir}/.git`);
      return Boolean(stat?.isDirectory?.());
    } catch {
      return false;
    }
  };

  const requireRepo = async (projectId: string) => {
    if (!(await isRepo(projectId))) {
      throw new Error(
        'Dit project heeft nog geen Git-repository. Initialiseer eerst Git.',
      );
    }
    return dirOf(projectId);
  };

  const readWorkdirFile = async (
    dir: string,
    filepath: string,
  ): Promise<string | null> => {
    try {
      const stat = await fs.promises.stat(`${dir}/${filepath}`);
      if (!stat?.isFile?.()) {
        return null;
      }
      const content = await fs.promises.readFile(`${dir}/${filepath}`, 'utf8');
      return bufferToText(content);
    } catch {
      return null;
    }
  };

  const readHeadFile = async (
    dir: string,
    filepath: string,
  ): Promise<string | null> => {
    try {
      const headOid = await git.resolveRef({fs, dir, ref: 'HEAD'});
      const result = await git.readBlob({
        fs,
        dir,
        oid: headOid,
        filepath,
      });
      return bufferToText(result.blob);
    } catch {
      return null;
    }
  };

  const isBinary = (text: string) => text.includes('\u0000');

  const init: GitService['init'] = async (
    projectId,
    defaultBranch = 'main',
  ) => {
    const dir = dirOf(projectId);
    if (await isRepo(projectId)) {
      return;
    }
    await git.init({fs, dir, defaultBranch});
  };

  const getStatus: GitService['getStatus'] = async projectId => {
    if (!(await isRepo(projectId))) {
      return {initialized: false, branch: null, changes: [], dirty: false};
    }
    const dir = dirOf(projectId);
    const [branch, matrix] = await Promise.all([
      git.currentBranch({fs, dir, fullname: false}).catch(() => null),
      git.statusMatrix({
        fs,
        dir,
        filter: filepath => !filepath.startsWith('.git/'),
      }),
    ]);
    const changes = (matrix as Array<[string, number, number, number]>)
      .map(mapStatusRow)
      .filter((change): change is GitChange => change !== null)
      .sort((a, b) => a.path.localeCompare(b.path));
    return {
      initialized: true,
      branch: branch ?? null,
      changes,
      dirty: changes.length > 0,
    };
  };

  const stage: GitService['stage'] = async (projectId, rawPath) => {
    const dir = await requireRepo(projectId);
    const filepath = normalizeGitPath(rawPath);
    if (filepath === '.git' || filepath.startsWith('.git/')) {
      throw new Error('De .git-map kan niet worden gestaged.');
    }
    const stat = await fs.promises.stat(`${dir}/${filepath}`).catch(() => null);
    if (stat) {
      await git.add({fs, dir, filepath});
    } else {
      await git.remove({fs, dir, filepath});
    }
  };

  const unstage: GitService['unstage'] = async (projectId, rawPath) => {
    const dir = await requireRepo(projectId);
    const filepath = normalizeGitPath(rawPath);
    await git.resetIndex({fs, dir, filepath});
  };

  const stageAll: GitService['stageAll'] = async projectId => {
    const status = await getStatus(projectId);
    if (!status.initialized) {
      throw new Error('Initialiseer eerst Git.');
    }
    let count = 0;
    for (const change of status.changes) {
      if (change.unstaged) {
        await stage(projectId, change.path);
        count += 1;
      }
    }
    return count;
  };

  const commit: GitService['commit'] = async (projectId, message, author) => {
    const dir = await requireRepo(projectId);
    const cleanMessage = message.trim();
    if (!cleanMessage) {
      throw new Error('Voer een commitbeschrijving in.');
    }
    if (cleanMessage.length > 2000) {
      throw new Error('Commitbeschrijving is te lang (maximaal 2000 tekens).');
    }
    const matrix = (await git.statusMatrix({
      fs,
      dir,
      filter: filepath => !filepath.startsWith('.git/'),
    })) as Array<[string, number, number, number]>;
    const hasStaged = matrix.some(row => {
      const change = mapStatusRow(row);
      return Boolean(change?.staged);
    });
    if (!hasStaged) {
      throw new Error(
        'Er zijn geen gestagede wijzigingen. Stage eerst minstens één bestand.',
      );
    }
    const name = author?.name?.trim() || DEFAULT_AUTHOR.name;
    const email = author?.email?.trim() || DEFAULT_AUTHOR.email;
    const oid = await git.commit({
      fs,
      dir,
      message: cleanMessage,
      author: {name, email},
      committer: {name, email},
    });
    return {oid, message: cleanMessage};
  };

  const log: GitService['log'] = async (projectId, depth = 20) => {
    const dir = await requireRepo(projectId);
    try {
      const entries = await git.log({
        fs,
        dir,
        depth: Math.max(1, Math.min(100, depth)),
      });
      return entries.map((entry: any) => ({
        oid: entry.oid,
        message: String(entry.commit.message || '').trim(),
        authorName: entry.commit.author?.name || 'Onbekend',
        authorEmail: entry.commit.author?.email || '',
        timestamp: (entry.commit.author?.timestamp ?? 0) * 1000,
        parents: Array.isArray(entry.commit.parent) ? entry.commit.parent : [],
      }));
    } catch (error) {
      // Fresh repositories without commits have an unborn HEAD.
      if (
        String(error).includes('Could not find') ||
        String(error).includes('Resolve')
      ) {
        return [];
      }
      throw error;
    }
  };

  const branches: GitService['branches'] = async projectId => {
    const dir = await requireRepo(projectId);
    const [current, list] = await Promise.all([
      git.currentBranch({fs, dir, fullname: false}).catch(() => null),
      git.listBranches({fs, dir}),
    ]);
    return {current: current ?? null, branches: (list as string[]).sort()};
  };

  const createBranch: GitService['createBranch'] = async (
    projectId,
    rawName,
  ) => {
    const dir = await requireRepo(projectId);
    const name = validateBranchName(rawName);
    const list = (await git.listBranches({fs, dir})) as string[];
    if (list.includes(name)) {
      throw new Error(`Branch "${name}" bestaat al.`);
    }
    await git.branch({fs, dir, ref: name, checkout: false});
  };

  const checkoutBranch: GitService['checkoutBranch'] = async (
    projectId,
    rawName,
  ) => {
    const dir = await requireRepo(projectId);
    const name = validateBranchName(rawName);
    const info = await branches(projectId);
    if (!info.branches.includes(name)) {
      throw new Error(`Branch "${name}" bestaat niet.`);
    }
    if (info.current === name) {
      return;
    }
    const status = await getStatus(projectId);
    if (status.dirty) {
      throw new Error(
        'Wisselen van branch is gestopt: niet-gecommitte wijzigingen zouden verloren gaan. Commit of stage eerst je wijzigingen.',
      );
    }
    try {
      await git.checkout({fs, dir, ref: name, force: false});
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/overwrite|would be overwritten|untracked/i.test(message)) {
        throw new Error(
          'Wisselen van branch is gestopt: niet-gecommitte wijzigingen zouden verloren gaan. Commit of stage eerst je wijzigingen.',
        );
      }
      throw error;
    }
  };

  const diff: GitService['diff'] = async (projectId, rawPath) => {
    const dir = await requireRepo(projectId);
    const filepath = normalizeGitPath(rawPath);
    const [oldText, newText] = await Promise.all([
      readHeadFile(dir, filepath),
      readWorkdirFile(dir, filepath),
    ]);
    const before = oldText ?? '';
    const after = newText ?? '';
    if (isBinary(before) || isBinary(after)) {
      return {
        path: filepath,
        diff: 'Binair bestand: er wordt geen tekstuele diff getoond.',
        oldText: '',
        newText: '',
        binary: true,
      };
    }
    const fullDiff = createUnifiedDiff(filepath, before, after);
    const truncated = fullDiff.length > MAX_DIFF_CHARS;
    return {
      path: filepath,
      diff: truncated
        ? `${fullDiff.slice(0, MAX_DIFF_CHARS)}\n… diff afgekapt (${fullDiff.length - MAX_DIFF_CHARS} tekens weggelaten).`
        : fullDiff,
      oldText: before,
      newText: after,
      binary: false,
    };
  };

  return {
    isRepo,
    init,
    getStatus,
    stage,
    unstage,
    stageAll,
    commit,
    log,
    branches,
    createBranch,
    checkoutBranch,
    diff,
  };
}

export const gitService = createGitService(createRnfsGitFs(), projectId =>
  resolveWithin(getProjectsRoot(), sanitizeFileSegment(projectId, 'project')),
);
