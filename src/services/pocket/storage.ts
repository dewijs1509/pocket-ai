import * as RNFS from '@dr.pogodin/react-native-fs';

/** Local, app-private folders for POCKET AI data. Nothing here is uploaded. */
export function getPocketRoot(): string {
  return `${RNFS.DocumentDirectoryPath}/pocket-ai`;
}

export function getProjectsRoot(): string {
  return `${getPocketRoot()}/projects`;
}

export function getCheckpointsRoot(): string {
  return `${getPocketRoot()}/checkpoints`;
}

export function getExportsRoot(): string {
  return `${getPocketRoot()}/exports`;
}

export function getPocketDocumentPath(id: string): string {
  return `${getPocketRoot()}/documents/${sanitizeFileSegment(id, 'document')}`;
}

/** Make one path segment safe: no separators, no traversal, no NUL bytes. */
export function sanitizeFileSegment(value: string, fallback = 'file'): string {
  const normalized = (value || '')
    .normalize('NFKD')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .replace(/_+/g, '_')
    .slice(0, 96);
  return normalized.length > 0 ? normalized : fallback;
}

/**
 * Resolve a relative path inside `baseDir` and reject traversal.
 * Both arguments use forward slashes.
 */
export function resolveWithin(baseDir: string, relativePath: string): string {
  const base = normalizePath(baseDir).replace(/\/+$/, '');
  const raw = (relativePath || '').replace(/\\/g, '/').trim();
  if (raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    throw new Error('Absolute paden zijn niet toegestaan.');
  }
  const parts = raw.split('/').filter(part => part.length > 0 && part !== '.');
  if (parts.some(part => part === '..')) {
    throw new Error('Paden met ".." zijn niet toegestaan.');
  }
  const target = `${base}/${parts.join('/')}`.replace(/\/+$/, '');
  if (target !== base && !target.startsWith(`${base}/`)) {
    throw new Error('Pad valt buiten de toegestane map.');
  }
  return target;
}

/** Relative path with forward slashes and no leading slash. */
export function normalizeRelativePath(relativePath: string): string {
  const raw = (relativePath || '').replace(/\\/g, '/').trim();
  if (raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    throw new Error('Absolute paden zijn niet toegestaan.');
  }
  const parts = raw.split('/').filter(part => part.length > 0 && part !== '.');
  if (parts.some(part => part === '..')) {
    throw new Error('Paden met ".." zijn niet toegestaan.');
  }
  return parts.join('/');
}

export function normalizePath(path: string): string {
  const replaced = path.replace(/\\/g, '/');
  const prefix = replaced.startsWith('/') ? '/' : '';
  const parts: string[] = [];
  for (const part of replaced.split('/')) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      if (parts.length > 0) {
        parts.pop();
      }
      continue;
    }
    parts.push(part);
  }
  return `${prefix}${parts.join('/')}`;
}

export async function ensureDir(path: string): Promise<void> {
  if (!(await RNFS.exists(path))) {
    await RNFS.mkdir(path);
  }
}

export async function ensurePocketDirectories(): Promise<void> {
  await Promise.all([
    ensureDir(getPocketRoot()),
    ensureDir(getProjectsRoot()),
    ensureDir(getCheckpointsRoot()),
    ensureDir(getExportsRoot()),
    ensureDir(`${getPocketRoot()}/documents`),
  ]);
}
