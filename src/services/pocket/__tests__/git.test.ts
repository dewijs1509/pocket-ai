import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import {
  createGitService,
  mapStatusRow,
  normalizeGitPath,
  validateBranchName,
} from '../git';

describe('pocket git helpers', () => {
  it('validates branch names and git paths', () => {
    expect(validateBranchName('feature/ai-panel')).toBe('feature/ai-panel');
    expect(() => validateBranchName('')).toThrow('branchnaam');
    expect(() => validateBranchName('-bad')).toThrow('Ongeldige');
    expect(() => validateBranchName('a..b')).toThrow('Ongeldige');
    expect(() => validateBranchName('a//b')).toThrow('Ongeldige');
    expect(() => validateBranchName('main.lock')).toThrow('Ongeldige');
    expect(normalizeGitPath('./src/app.ts')).toBe('src/app.ts');
    expect(() => normalizeGitPath('../secret')).toThrow('Ongeldig');
    expect(() => normalizeGitPath('/etc/passwd')).toThrow('Ongeldig');
  });

  it('maps isomorphic-git status rows to readable changes', () => {
    expect(mapStatusRow(['a.txt', 1, 1, 1])).toBeNull();
    expect(mapStatusRow(['new.txt', 0, 2, 0])).toEqual({
      path: 'new.txt',
      status: 'untracked',
      staged: false,
      unstaged: true,
    });
    expect(mapStatusRow(['new.txt', 0, 2, 2])).toEqual({
      path: 'new.txt',
      status: 'added',
      staged: true,
      unstaged: false,
    });
    expect(mapStatusRow(['a.txt', 1, 2, 1])).toEqual({
      path: 'a.txt',
      status: 'modified',
      staged: false,
      unstaged: true,
    });
    expect(mapStatusRow(['a.txt', 1, 2, 3])).toEqual({
      path: 'a.txt',
      status: 'modified',
      staged: true,
      unstaged: true,
    });
    expect(mapStatusRow(['gone.txt', 1, 0, 0])).toEqual({
      path: 'gone.txt',
      status: 'deleted',
      staged: true,
      unstaged: false,
    });
    expect(mapStatusRow(['gone.txt', 1, 0, 1])).toEqual({
      path: 'gone.txt',
      status: 'deleted',
      staged: false,
      unstaged: true,
    });
  });
});

describe('pocket git service on a real temporary repository', () => {
  let root: string;
  let dir: string;
  let service: ReturnType<typeof createGitService>;

  beforeEach(async () => {
    root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'pocket-git-'));
    dir = path.join(root, 'demo');
    await fs.promises.mkdir(dir, {recursive: true});
    service = createGitService(fs, () => dir);
  });

  afterEach(async () => {
    await fs.promises.rm(root, {recursive: true, force: true});
  });

  const write = (rel: string, content: string) =>
    fs.promises.writeFile(path.join(dir, rel), content, 'utf8');

  it('initialises, stages, commits, logs, diffs and branches', async () => {
    expect(await service.isRepo('demo')).toBe(false);
    expect((await service.getStatus('demo')).initialized).toBe(false);
    await service.init('demo');
    expect(await service.isRepo('demo')).toBe(true);
    const initial = await service.getStatus('demo');
    expect(initial).toMatchObject({
      initialized: true,
      branch: 'main',
      dirty: false,
    });
    expect(await service.log('demo')).toEqual([]);

    await write('app.js', 'const a = 1;\n');
    await fs.promises.mkdir(path.join(dir, 'src'));
    await write('src/util.js', 'export const x = 1;\n');

    let status = await service.getStatus('demo');
    expect(status.changes.map(change => change.path)).toEqual([
      'app.js',
      'src/util.js',
    ]);
    expect(status.changes.every(change => change.status === 'untracked')).toBe(
      true,
    );

    await expect(service.commit('demo', 'Te vroeg')).rejects.toThrow(
      'geen gestagede wijzigingen',
    );

    expect(await service.stageAll('demo')).toBe(2);
    status = await service.getStatus('demo');
    expect(
      status.changes.every(change => change.staged && !change.unstaged),
    ).toBe(true);
    expect(status.changes.every(change => change.status === 'added')).toBe(
      true,
    );

    const first = await service.commit('demo', 'Eerste commit', {
      name: 'Tester',
      email: 'tester@local',
    });
    expect(first.oid).toMatch(/^[0-9a-f]{40}$/);
    status = await service.getStatus('demo');
    expect(status.dirty).toBe(false);
    let commits = await service.log('demo');
    expect(commits).toHaveLength(1);
    expect(commits[0]).toMatchObject({
      oid: first.oid,
      message: 'Eerste commit',
      authorName: 'Tester',
    });

    await write('app.js', 'const a = 2;\n');
    status = await service.getStatus('demo');
    expect(status.changes).toEqual([
      {path: 'app.js', status: 'modified', staged: false, unstaged: true},
    ]);
    const diff = await service.diff('demo', 'app.js');
    expect(diff.binary).toBe(false);
    expect(diff.diff).toContain('-const a = 1;');
    expect(diff.diff).toContain('+const a = 2;');

    await service.stage('demo', 'app.js');
    status = await service.getStatus('demo');
    expect(status.changes[0]).toMatchObject({staged: true, unstaged: false});
    await service.unstage('demo', 'app.js');
    status = await service.getStatus('demo');
    expect(status.changes[0]).toMatchObject({staged: false, unstaged: true});

    await service.stage('demo', 'app.js');
    const second = await service.commit('demo', 'Tweede commit');
    commits = await service.log('demo');
    expect(commits).toHaveLength(2);
    expect(commits[0].oid).toBe(second.oid);
    expect(commits[0].parents).toEqual([first.oid]);

    // Deleting a tracked file and staging it records a deletion commit.
    await fs.promises.unlink(path.join(dir, 'app.js'));
    status = await service.getStatus('demo');
    expect(status.changes[0]).toMatchObject({
      path: 'app.js',
      status: 'deleted',
      staged: false,
      unstaged: true,
    });
    await service.stage('demo', 'app.js');
    await service.commit('demo', 'Bestand verwijderd');
    expect((await service.getStatus('demo')).dirty).toBe(false);
    expect((await service.log('demo'))[0].message).toBe('Bestand verwijderd');

    // Branch creation and checkout.
    const branches = await service.branches('demo');
    expect(branches.current).toBe('main');
    expect(branches.branches).toEqual(['main']);
    await expect(service.createBranch('demo', 'main')).rejects.toThrow(
      'bestaat al',
    );
    await service.createBranch('demo', 'feature/test');
    expect((await service.branches('demo')).branches).toEqual([
      'feature/test',
      'main',
    ]);
    await service.checkoutBranch('demo', 'feature/test');
    expect((await service.branches('demo')).current).toBe('feature/test');
    await write('app.js', 'const back = true;\n');
    await expect(service.checkoutBranch('demo', 'main')).rejects.toThrow(
      /niet-gecommitte|overwrite/i,
    );
  });

  it('refuses git operations for paths outside the project and bad ids', async () => {
    await service.init('demo');
    await write('app.js', 'x');
    await expect(service.stage('demo', '../escape.txt')).rejects.toThrow(
      'Ongeldig',
    );
    await expect(service.stage('demo', '.git/config')).rejects.toThrow('.git');
    expect(() => service.getStatus('../demo')).toBeDefined();
    await expect(service.getStatus('../demo')).rejects.toThrow('project-id');
  });

  it('treats binary files as non-textual diffs', async () => {
    await service.init('demo');
    await fs.promises.writeFile(
      path.join(dir, 'image.bin'),
      Buffer.from([0x47, 0x00, 0x01, 0x02]),
    );
    await service.stage('demo', 'image.bin');
    const diff = await service.diff('demo', 'image.bin');
    expect(diff.binary).toBe(true);
    expect(diff.diff).toContain('Binair bestand');
  });
});
