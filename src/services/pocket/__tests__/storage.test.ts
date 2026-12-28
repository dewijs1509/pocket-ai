import {
  normalizePath,
  normalizeRelativePath,
  resolveWithin,
  sanitizeFileSegment,
} from '../storage';

describe('pocket storage path safety', () => {
  it('sanitizes file segments and removes traversal characters', () => {
    expect(sanitizeFileSegment('../evil/name.txt')).toBe('_evil_name.txt');
    expect(sanitizeFileSegment('normal name.md')).toBe('normal_name.md');
    expect(sanitizeFileSegment('')).toBe('file');
    expect(sanitizeFileSegment('...', 'fallback')).toBe('fallback');
    expect(sanitizeFileSegment('a\u0000b')).toBe('ab');
  });

  it('resolves paths inside a base directory', () => {
    const base = '/data/pocket-ai/projects/demo';
    expect(resolveWithin(base, 'src/app.ts')).toBe(`${base}/src/app.ts`);
    expect(resolveWithin(base, '')).toBe(base);
    expect(resolveWithin(base, './a/./b.txt')).toBe(`${base}/a/b.txt`);
  });

  it('rejects traversal and absolute paths', () => {
    const base = '/data/projects/demo';
    expect(() => resolveWithin(base, '../secret')).toThrow('..');
    expect(() => resolveWithin(base, 'a/../../secret')).toThrow('..');
    expect(() => resolveWithin(base, '/etc/passwd')).toThrow('Absolute');
    expect(() => resolveWithin(base, 'C:\\Windows\\win.ini')).toThrow(
      'Absolute',
    );
    expect(() => normalizeRelativePath('../x')).toThrow('..');
    expect(() => normalizeRelativePath('/x')).toThrow('Absolute');
  });

  it('normalizes relative paths and general paths', () => {
    expect(normalizeRelativePath('src\\app.ts')).toBe('src/app.ts');
    expect(normalizeRelativePath('./a//b/')).toBe('a/b');
    expect(normalizePath('/a/b/../c/./d')).toBe('/a/c/d');
    expect(normalizePath('a/../../b')).toBe('b');
  });
});
