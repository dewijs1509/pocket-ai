import Share from 'react-native-share';
import * as RNFS from '@dr.pogodin/react-native-fs';

import {
  clearPocketShareCache,
  getPocketShareCacheDir,
  sharePocketFile,
  toLocalSharePath,
} from '../share';

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {open: jest.fn().mockResolvedValue({})},
}));

const shareOpen = Share.open as jest.Mock;
const rnfs = RNFS as unknown as {
  exists: jest.Mock;
  mkdir: jest.Mock;
  copyFile: jest.Mock;
  readDir: jest.Mock;
  unlink: jest.Mock;
};

describe('POCKET file sharing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    rnfs.exists.mockImplementation(
      async path => path !== getPocketShareCacheDir(),
    );
    rnfs.mkdir.mockResolvedValue(undefined);
    rnfs.copyFile.mockResolvedValue(true);
    rnfs.readDir.mockResolvedValue([]);
    rnfs.unlink.mockResolvedValue(undefined);
    shareOpen.mockResolvedValue({});
  });

  it('converts file URIs and plain paths to a local path', () => {
    expect(toLocalSharePath('file:///data/app/pocket-ai/doc.txt')).toBe(
      '/data/app/pocket-ai/doc.txt',
    );
    expect(toLocalSharePath('file:///data/app/my%20notes.md')).toBe(
      '/data/app/my notes.md',
    );
    expect(toLocalSharePath('/data/app/pocket-ai/doc.txt')).toBe(
      '/data/app/pocket-ai/doc.txt',
    );
    expect(toLocalSharePath('content://provider/doc/1')).toBeNull();
    expect(toLocalSharePath('https://example.test/doc.txt')).toBeNull();
    expect(toLocalSharePath('')).toBeNull();
  });

  it('stages a private-folder document in the cache before sharing', async () => {
    await sharePocketFile({
      uri: '/data/user/0/com.pocketpalai/files/pocket-ai/documents/abc_test.txt',
      mime: 'text/plain',
      title: 'test.txt',
    });

    expect(rnfs.mkdir).toHaveBeenCalledWith(getPocketShareCacheDir());
    expect(rnfs.copyFile).toHaveBeenCalledWith(
      '/data/user/0/com.pocketpalai/files/pocket-ai/documents/abc_test.txt',
      `${getPocketShareCacheDir()}/abc_test.txt`,
    );
    expect(shareOpen).toHaveBeenCalledWith({
      url: `file://${getPocketShareCacheDir()}/abc_test.txt`,
      type: 'text/plain',
      title: 'test.txt',
      failOnCancel: false,
    });
  });

  it('shares a content URI directly without copying', async () => {
    await sharePocketFile({
      uri: 'content://provider/doc/1',
      mime: 'application/pdf',
      title: 'doc.pdf',
    });

    expect(rnfs.copyFile).not.toHaveBeenCalled();
    expect(shareOpen).toHaveBeenCalledWith({
      url: 'content://provider/doc/1',
      type: 'application/pdf',
      title: 'doc.pdf',
      failOnCancel: false,
    });
  });

  it('removes stale shared copies before staging and during cache cleanup', async () => {
    rnfs.exists.mockResolvedValue(true);
    rnfs.readDir.mockResolvedValue([
      {path: `${getPocketShareCacheDir()}/old.txt`},
    ]);

    await sharePocketFile({
      uri: 'file:///data/app/export.json',
      mime: 'application/json',
      title: 'POCKET AI export',
    });

    expect(rnfs.unlink).toHaveBeenCalledWith(
      `${getPocketShareCacheDir()}/old.txt`,
    );
    expect(rnfs.mkdir).not.toHaveBeenCalled();
    expect(shareOpen).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `file://${getPocketShareCacheDir()}/export.json`,
        type: 'application/json',
      }),
    );

    rnfs.unlink.mockClear();
    await clearPocketShareCache();
    expect(rnfs.unlink).toHaveBeenCalledTimes(1);
  });

  it('does not fail when the share cache is missing or unreadable', async () => {
    rnfs.exists.mockResolvedValue(false);
    await expect(clearPocketShareCache()).resolves.toBeUndefined();

    rnfs.exists.mockResolvedValue(true);
    rnfs.readDir.mockRejectedValue(new Error('unreadable'));
    await expect(clearPocketShareCache()).resolves.toBeUndefined();
  });
});
