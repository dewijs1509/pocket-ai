import * as RNFS from '@dr.pogodin/react-native-fs';
import Share from 'react-native-share';

import {sanitizeFileSegment} from './storage';

/**
 * react-native-share's Android FileProvider only exposes the app cache folder
 * (and Download/). POCKET documents and exports live in the app's private
 * files folder, so sharing those paths directly makes the native provider
 * return no URI. Stage a short-lived copy in the app cache and share that.
 */
export function getPocketShareCacheDir(): string {
  return `${RNFS.CachesDirectoryPath}/pocket-share`;
}

/** Convert a file URI or absolute path to a local path. Returns null for non-file URIs. */
export function toLocalSharePath(uri: string): string | null {
  const value = (uri || '').trim();
  if (!value) {
    return null;
  }
  if (/^content:\/\//i.test(value)) {
    return null;
  }
  if (/^file:\/\//i.test(value)) {
    const raw = value.replace(/^file:\/\//i, '');
    try {
      return decodeURI(raw);
    } catch {
      return raw;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    return null;
  }
  return value;
}

export async function clearPocketShareCache(): Promise<void> {
  const dir = getPocketShareCacheDir();
  try {
    if (!(await RNFS.exists(dir))) {
      return;
    }
    const entries = await RNFS.readDir(dir);
    for (const entry of entries) {
      await RNFS.unlink(entry.path).catch(() => undefined);
    }
  } catch {
    // Cache cleanup is best-effort and must never block sharing or wiping.
  }
}

export async function sharePocketFile(input: {
  uri: string;
  mime?: string;
  title: string;
}): Promise<void> {
  const localPath = toLocalSharePath(input.uri);
  if (!localPath) {
    // Provider URIs (content://) already have read permission for the chooser.
    await Share.open({
      url: input.uri,
      type: input.mime || '*/*',
      title: input.title,
      failOnCancel: false,
    });
    return;
  }

  const dir = getPocketShareCacheDir();
  await clearPocketShareCache();
  if (!(await RNFS.exists(dir))) {
    await RNFS.mkdir(dir);
  }
  const fileName = sanitizeFileSegment(
    localPath.split('/').pop() || 'pocket-file',
    'pocket-file',
  );
  const stagedPath = `${dir}/${fileName}`;
  await RNFS.copyFile(localPath, stagedPath);
  await Share.open({
    url: `file://${stagedPath}`,
    type: input.mime || '*/*',
    title: input.title,
    failOnCancel: false,
  });
}
