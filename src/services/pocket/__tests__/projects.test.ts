import {
  checkJavaScriptSyntax,
  createProjectService,
  createUnifiedDiff,
  languageFromFilename,
  transformEsmForSyntaxCheck,
} from '../projects';
import type {ProjectFs, ProjectFsDirEntry} from '../projects';

class MemoryFs implements ProjectFs {
  files = new Map<string, string>();
  dirs = new Set<string>(['/']);

  private parent(path: string) {
    const index = path.lastIndexOf('/');
    return index <= 0 ? '/' : path.slice(0, index);
  }

  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async readFile(path: string, _encoding?: string): Promise<string> {
    const value = this.files.get(path);
    if (value === undefined) {
      throw new Error(`ENOENT: ${path}`);
    }
    return value;
  }
  async writeFile(path: string, content: string, _encoding?: string) {
    let cursor = this.parent(path);
    while (cursor !== '/') {
      this.dirs.add(cursor);
      cursor = this.parent(cursor);
    }
    this.files.set(path, content);
  }
  async unlink(path: string): Promise<void> {
    if (this.dirs.has(path)) {
      if (this.files.has(path)) {
        this.files.delete(path);
      } else {
        // Directory removal happens only after children are gone.
        this.dirs.delete(path);
      }
      return;
    }
    if (!this.files.delete(path)) {
      throw new Error(`ENOENT: ${path}`);
    }
  }
  async readDir(path: string): Promise<ProjectFsDirEntry[]> {
    const entries: ProjectFsDirEntry[] = [];
    const seen = new Set<string>();
    const prefix = path === '/' ? '/' : `${path}/`;
    for (const file of this.files.keys()) {
      if (!file.startsWith(prefix)) {
        continue;
      }
      const rest = file.slice(prefix.length);
      const name = rest.split('/')[0];
      if (!name || seen.has(name)) {
        continue;
      }
      seen.add(name);
      const full = `${prefix}${name}`;
      const isDir = rest.includes('/');
      entries.push({
        name,
        path: full,
        isFile: () => !isDir,
        isDirectory: () => isDir,
      });
    }
    for (const dir of this.dirs) {
      if (dir === path || !dir.startsWith(prefix)) {
        continue;
      }
      const rest = dir.slice(prefix.length);
      if (rest.includes('/')) {
        continue;
      }
      if (!seen.has(rest)) {
        entries.push({
          name: rest,
          path: dir,
          isFile: () => false,
          isDirectory: () => true,
        });
      }
    }
    return entries;
  }
  async stat(path: string) {
    const file = this.files.get(path);
    if (file !== undefined) {
      return {size: file.length, isFile: () => true, isDirectory: () => false};
    }
    if (this.dirs.has(path)) {
      return {size: 0, isFile: () => false, isDirectory: () => true};
    }
    throw new Error(`ENOENT: ${path}`);
  }
}

describe('pocket project helpers', () => {
  it('maps file names to languages', () => {
    expect(languageFromFilename('App.tsx')).toBe('typescript');
    expect(languageFromFilename('script.js')).toBe('javascript');
    expect(languageFromFilename('main.py')).toBe('python');
    expect(languageFromFilename('README')).toBe('text');
  });

  it('creates a unified-style diff for edits', () => {
    const diff = createUnifiedDiff('a.txt', 'one\ntwo\n', 'one\nthree\n');
    expect(diff).toContain('--- a/a.txt');
    expect(diff).toContain('+++ b/a.txt');
    expect(diff).toContain('-two');
    expect(diff).toContain('+three');
    expect(createUnifiedDiff('a.txt', 'same', 'same')).toBe('');
  });

  it('checks JavaScript syntax after stripping ESM syntax', () => {
    expect(
      transformEsmForSyntaxCheck('import x from "y";\nexport const a = 1;'),
    ).toContain('const a = 1;');
    expect(
      checkJavaScriptSyntax('export function f() { return 1; }'),
    ).toBeNull();
    expect(checkJavaScriptSyntax('function (')).not.toBeNull();
  });
});

describe('pocket project service', () => {
  const setup = () => {
    const fs = new MemoryFs();
    let clock = 1000;
    const service = createProjectService(fs, {
      projectsRoot: '/projects',
      checkpointsRoot: '/checkpoints',
      now: () => (clock += 1),
    });
    return {fs, service};
  };

  it('writes, reads, lists, searches and deletes project files', async () => {
    const {service} = setup();
    const created = await service.writeFile(
      'demo',
      'src/app.ts',
      'const x = 1;\n',
    );
    expect(created.kind).toBe('created');
    expect(created.diff).toContain('+const x = 1;');
    const updated = await service.writeFile(
      'demo',
      'src/app.ts',
      'const x = 2;\n',
    );
    expect(updated.kind).toBe('updated');
    expect(updated.diff).toContain('-const x = 1;');
    const unchanged = await service.writeFile(
      'demo',
      'src/app.ts',
      'const x = 2;\n',
    );
    expect(unchanged.kind).toBe('unchanged');
    expect(await service.readFile('demo', 'src/app.ts')).toBe('const x = 2;\n');

    const tree = await service.listFiles('demo');
    expect(tree[0].name).toBe('src');
    expect(tree[0].children?.[0].path).toBe('src/app.ts');

    const hits = await service.search('demo', 'X = 2');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({path: 'src/app.ts', line: 1});

    await service.deleteFile('demo', 'src/app.ts');
    expect((await service.getStats('demo')).files).toBe(0);
  });

  it('blocks path traversal through the service', async () => {
    const {service} = setup();
    await expect(
      service.writeFile('demo', '../escape.txt', 'x'),
    ).rejects.toThrow('..');
    await expect(service.readFile('demo', '/etc/passwd')).rejects.toThrow(
      'Absolute',
    );
  });

  it('creates checkpoints and restores them', async () => {
    const {service} = setup();
    await service.writeFile('demo', 'index.js', 'const a = 1;\n');
    const checkpoint = await service.createCheckpoint('demo', 'start');
    expect(checkpoint.fileCount).toBe(1);
    const list = await service.listCheckpoints('demo');
    expect(list.map(item => item.id)).toContain(checkpoint.id);

    await service.writeFile('demo', 'index.js', 'const a = 2;\n');
    await service.writeFile('demo', 'extra.txt', 'extra');
    await service.restoreCheckpoint('demo', checkpoint.id);
    expect(await service.readFile('demo', 'index.js')).toBe('const a = 1;\n');
    expect((await service.listFiles('demo')).map(node => node.name)).toEqual([
      'index.js',
    ]);
  });

  it('keeps .git out of project files, search and checkpoint restores', async () => {
    const {fs, service} = setup();
    await service.writeFile('demo', 'index.js', 'const a = 1;\n');
    await fs.writeFile('/projects/demo/.git/config', '[core]');
    await fs.writeFile('/projects/demo/.git/HEAD', 'ref: refs/heads/main');
    await fs.writeFile('/projects/demo/sub/.git/keep', 'nested');
    expect(
      (await service.listFiles('demo')).map(node => node.name).sort(),
    ).toEqual(['index.js', 'sub']);
    await expect(service.readFile('demo', '.git/config')).rejects.toThrow(
      /\.git/,
    );
    await expect(
      service.writeFile('demo', '.git/config', 'gewijzigd'),
    ).rejects.toThrow(/\.git/);
    expect(await service.search('demo', 'refs/heads')).toEqual([]);
    const checkpoint = await service.createCheckpoint('demo', 'start');
    await service.writeFile('demo', 'index.js', 'const a = 2;\n');
    await fs.writeFile('/projects/demo/.git/extra', 'blijft');
    await service.restoreCheckpoint('demo', checkpoint.id);
    expect(fs.files.get('/projects/demo/.git/config')).toBe('[core]');
    expect(fs.files.get('/projects/demo/.git/extra')).toBe('blijft');
    expect(await service.readFile('demo', 'index.js')).toBe('const a = 1;\n');
  });

  it('runs JSON and JavaScript syntax checks only', async () => {
    const {service} = setup();
    await service.writeFile('demo', 'ok.json', '{"a":1}');
    await service.writeFile('demo', 'ok.js', 'export const a = 1;');
    await service.writeFile('demo', 'bad.json', '{oops');
    await service.writeFile('demo', 'bad.js', 'function (');
    await service.writeFile('demo', 'ignore.ts', 'const broken: = 1;');
    const result = await service.runChecks('demo');
    expect(result.ok).toBe(false);
    expect(result.checked).toBe(4);
    expect(result.errors.map(error => error.path).sort()).toEqual([
      'bad.js',
      'bad.json',
    ]);
    expect(result.summary).toMatch(/2 fout/);
  });

  it('removes a project and its checkpoints', async () => {
    const {service} = setup();
    await service.writeFile('demo', 'a.txt', 'a');
    await service.createCheckpoint('demo', 'start');
    await service.removeProject('demo');
    expect(await service.listFiles('demo')).toEqual([]);
    expect(await service.listCheckpoints('demo')).toEqual([]);
  });
});
