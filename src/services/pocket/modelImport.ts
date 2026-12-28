/**
 * Helpers for importing local GGUF model files from device storage.
 * The importer copies the picked file into the app's private models folder,
 * checks the GGUF magic header and then registers it with ModelStore.
 */

const MAX_BASENAME_LENGTH = 120;

/** True when the filename has a `.gguf` extension (case-insensitive). */
export function isGgufFilename(name: string): boolean {
  return /\.gguf$/i.test((name ?? '').trim());
}

/**
 * Turn a picked display name into a safe basename inside the models folder.
 * Removes path separators and traversal, limits length and guarantees `.gguf`.
 */
export function sanitizeModelFilename(rawName: string): string {
  const base = (rawName ?? '').split(/[\\/]/).pop() ?? '';
  let cleaned = base
    .normalize('NFKC')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '');
  if (!cleaned) {
    cleaned = 'model.gguf';
  }
  if (!isGgufFilename(cleaned)) {
    cleaned = `${cleaned}.gguf`;
  }
  if (cleaned.length > MAX_BASENAME_LENGTH) {
    const stem = cleaned.slice(0, -5);
    const keep = Math.max(1, MAX_BASENAME_LENGTH - 5);
    cleaned = `${stem.slice(0, keep)}.gguf`;
  }
  return cleaned;
}

/** Build a non-conflicting copy name such as `model_1.gguf`. */
export function nextModelCopyName(filename: string, counter: number): string {
  const safeCounter = Math.max(1, Math.trunc(counter));
  if (isGgufFilename(filename)) {
    return `${filename.slice(0, -5)}_${safeCounter}.gguf`;
  }
  return `${filename}_${safeCounter}.gguf`;
}

/**
 * The first four bytes of a GGUF file are ASCII "GGUF", which base64-encodes
 * to `R0dVRg==`. RNFS.read with base64 encoding returns that string.
 */
export function isGgufMagicBase64(head: string | null | undefined): boolean {
  const clean = (head ?? '').replace(/\s+/g, '');
  return clean.startsWith('R0dVRg');
}
