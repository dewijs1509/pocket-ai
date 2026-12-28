import * as Keychain from 'react-native-keychain';
import * as RNFS from '@dr.pogodin/react-native-fs';

import {PocketStore} from '../PocketStore';
import {getPocketRoot} from '../../services/pocket/storage';
import {simpleHash} from '../../utils/pocketFormat';
import type {PocketDocument} from '../../services/pocket/types';

const existsMock = RNFS.exists as jest.Mock;
const mkdirMock = RNFS.mkdir as jest.Mock;
const readFileMock = RNFS.readFile as jest.Mock;
const writeFileMock = RNFS.writeFile as jest.Mock;
const unlinkMock = RNFS.unlink as jest.Mock;
const moveFileMock = RNFS.moveFile as jest.Mock;
const setPasswordMock = Keychain.setGenericPassword as jest.Mock;
const getPasswordMock = Keychain.getGenericPassword as jest.Mock;
const resetPasswordMock = Keychain.resetGenericPassword as jest.Mock;

const original = {
  exists: existsMock.getMockImplementation(),
  mkdir: mkdirMock.getMockImplementation(),
  readFile: readFileMock.getMockImplementation(),
  writeFile: writeFileMock.getMockImplementation(),
  unlink: unlinkMock.getMockImplementation(),
  moveFile: moveFileMock.getMockImplementation(),
  setPassword: setPasswordMock.getMockImplementation(),
  getPassword: getPasswordMock.getMockImplementation(),
  resetPassword: resetPasswordMock.getMockImplementation(),
};

const metaPath = `${getPocketRoot()}/store/meta.json`;
const docsPath = `${getPocketRoot()}/store/documents.json`;

const validDoc: PocketDocument = {
  id: 'doc-1',
  name: 'notitie.md',
  mime: 'text/markdown',
  kind: 'markdown',
  sizeBytes: 20,
  uri: `${getPocketRoot()}/documents/doc-1_notitie.md`,
  addedAt: 10,
  charCount: 18,
  chunkCount: 1,
  text: 'Bewaard op dit toestel.',
  preview: 'Bewaard op dit toestel.',
  source: 'import',
  tags: [],
};

describe('PocketStore storage and app lock', () => {
  let files: Map<string, string>;
  let dirs: Set<string>;
  let storedCredential: {username: string; password: string} | null;

  beforeEach(() => {
    files = new Map();
    dirs = new Set();
    storedCredential = null;
    existsMock.mockImplementation(
      async (path: string) => files.has(path) || dirs.has(path),
    );
    mkdirMock.mockImplementation(async (path: string) => {
      dirs.add(path);
    });
    readFileMock.mockImplementation(async (path: string) => {
      const value = files.get(path);
      if (value === undefined) {
        throw new Error(`ENOENT: ${path}`);
      }
      return value;
    });
    writeFileMock.mockImplementation(async (path: string, content: string) => {
      files.set(path, content);
    });
    unlinkMock.mockImplementation(async (path: string) => {
      files.delete(path);
    });
    moveFileMock.mockImplementation(async (from: string, to: string) => {
      const value = files.get(from);
      files.delete(from);
      if (value !== undefined) {
        files.set(to, value);
      }
    });
    setPasswordMock.mockImplementation(
      async (username: string, password: string) => {
        storedCredential = {username, password};
        return 'mockPass';
      },
    );
    getPasswordMock.mockImplementation(async () => storedCredential ?? false);
    resetPasswordMock.mockImplementation(async () => {
      storedCredential = null;
      return true;
    });
  });

  afterAll(async () => {
    // Let fire-and-forget tasks from hydrate() settle before restoring mocks.
    await new Promise(resolve => setTimeout(resolve, 50));
    existsMock.mockImplementation(original.exists);
    mkdirMock.mockImplementation(original.mkdir);
    readFileMock.mockImplementation(original.readFile);
    writeFileMock.mockImplementation(original.writeFile);
    unlinkMock.mockImplementation(original.unlink);
    moveFileMock.mockImplementation(original.moveFile);
    setPasswordMock.mockImplementation(original.setPassword);
    getPasswordMock.mockImplementation(original.getPassword);
    resetPasswordMock.mockImplementation(original.resetPassword);
  });

  it('hydrates saved preferences, filters invalid documents and fills defaults', async () => {
    files.set(
      metaPath,
      JSON.stringify({
        preferences: {
          accent: 'onbekend',
          defaultMode: 'bestaat-niet',
          appLockEnabled: true,
          allowOptionalNetwork: false,
        },
        agents: [],
        workflows: [],
        documents: [],
        researchNotes: [],
      }),
    );
    files.set(docsPath, JSON.stringify([validDoc, {bad: true}, null]));
    storedCredential = {username: 'pocket_pin', password: 'stored-pin-hash'};
    const store = new PocketStore();
    await store.hydrate();
    expect(store.hydrated).toBe(true);
    expect(store.preferences.accent).toBe('violet');
    expect(store.preferences.defaultMode).toBe('general');
    expect(store.preferences.allowOptionalNetwork).toBe(false);
    expect(store.locked).toBe(true);
    expect(store.documents).toHaveLength(1);
    expect(store.documents[0].id).toBe('doc-1');
    expect(store.agents.length).toBeGreaterThan(0);
    expect(store.workflows.length).toBe(6);
    expect(store.workflows.map(item => item.id)).toContain(
      'builtin-conditional-summary',
    );
  });

  it('persists generated documents and restores them in a new instance', async () => {
    const store = new PocketStore();
    await store.hydrate();
    await store.addGeneratedDocument(
      'notitie.md',
      '  Hallo\nwereld  ',
      ['test'],
      'generated',
    );
    await store.persistNow();
    expect(files.has(metaPath)).toBe(true);
    expect(files.has(docsPath)).toBe(true);
    const savedDocs = JSON.parse(files.get(docsPath) as string);
    expect(savedDocs).toHaveLength(1);
    expect(savedDocs[0].name).toBe('notitie.md');
    expect(savedDocs[0].text).toBe('Hallo\nwereld');
    expect(savedDocs[0].chunkCount).toBeGreaterThan(0);
    expect(savedDocs[0].tags).toEqual(['test']);

    const restored = new PocketStore();
    await restored.hydrate();
    expect(restored.documents).toHaveLength(1);
    expect(restored.documents[0].text).toBe('Hallo\nwereld');
    expect(restored.documents[0].source).toBe('generated');
  });

  it('stores a salted PBKDF2 PIN hash, verifies it and removes it on disable', async () => {
    const store = new PocketStore();
    await store.hydrate();
    await expect(store.setAppLock('12')).rejects.toThrow(/4 tot 8 cijfers/);
    await store.setAppLock('8520');
    expect(store.preferences.appLockEnabled).toBe(true);
    expect(storedCredential?.password).toMatch(/^pbkdf2\$60000\$/);
    expect(storedCredential?.password).not.toContain('8520');
    expect(storedCredential?.password).not.toMatch(/^sha:/);

    store.lockNow();
    expect(store.locked).toBe(true);
    expect(await store.verifyPin('0000')).toBe(false);
    expect(store.locked).toBe(true);
    expect(await store.unlock('8520')).toBe(true);
    expect(store.locked).toBe(false);

    expect(await store.disableAppLock('0000')).toBe(false);
    expect(store.preferences.appLockEnabled).toBe(true);
    expect(await store.disableAppLock('8520')).toBe(true);
    expect(store.preferences.appLockEnabled).toBe(false);
    expect(store.locked).toBe(false);
    expect(storedCredential).toBeNull();
  });

  it('accepts a legacy sha PIN once and upgrades it to PBKDF2', async () => {
    storedCredential = {
      username: 'pocket_pin',
      password: `sha:${simpleHash('pocket:2468')}`,
    };
    const store = new PocketStore();
    await store.hydrate();
    expect(await store.verifyPin('2468')).toBe(true);
    expect(storedCredential?.password).toMatch(/^pbkdf2\$60000\$/);
    expect(storedCredential?.password).not.toMatch(/^sha:/);
    expect(await store.verifyPin('2468')).toBe(true);
    expect(await store.verifyPin('1357')).toBe(false);
  });

  it('disables a restored lock when the Keychain PIN entry is missing', async () => {
    files.set(metaPath, JSON.stringify({preferences: {appLockEnabled: true}}));
    storedCredential = null;
    const store = new PocketStore();
    await store.hydrate();
    expect(store.locked).toBe(false);
    expect(store.preferences.appLockEnabled).toBe(false);
    expect(store.storageWarning).toMatch(/PIN-hash/);
    expect(
      JSON.parse(files.get(metaPath) as string).preferences.appLockEnabled,
    ).toBe(false);
  });

  it('keeps a corrupt meta file as a backup and reports a storage warning', async () => {
    files.set(metaPath, '{niet-json');
    const store = new PocketStore();
    await store.hydrate();
    expect(store.hydrated).toBe(true);
    expect(store.storageWarning).toMatch(/beschadigd/);
    const backups = [...files.keys()].filter(key =>
      key.startsWith(`${metaPath}.corrupt-`),
    );
    expect(backups).toHaveLength(1);
    expect(files.get(backups[0])).toBe('{niet-json');
    expect(JSON.parse(files.get(metaPath) as string).version).toBe(1);
  });

  it('throttles repeated wrong PIN attempts and persists the guard', async () => {
    const store = new PocketStore();
    await store.hydrate();
    await store.setAppLock('8520');
    store.lockNow();
    expect(store.locked).toBe(true);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await store.verifyPin('0000')).toBe(false);
    }
    expect(store.pinFailedAttempts).toBe(5);
    expect(store.pinLockedUntil).toBeGreaterThan(Date.now());
    expect(await store.unlock('8520')).toBe(false);
    await store.persistNow();
    expect(
      JSON.parse(files.get(metaPath) as string).pinGuard.failedAttempts,
    ).toBe(5);
  });
});
