/**
 * Lightweight, dependency-free syntax highlighting for the read-only preview in
 * the Developer Workspace. It is intentionally simple: line-based tokenisation
 * for comments, strings, numbers and common keywords. It is not a parser.
 */

export type HighlightKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'literal';

export interface HighlightToken {
  text: string;
  kind: HighlightKind;
}

const KEYWORDS = new Set([
  'abstract',
  'and',
  'as',
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'def',
  'default',
  'del',
  'do',
  'elif',
  'else',
  'enum',
  'export',
  'extends',
  'final',
  'finally',
  'fn',
  'for',
  'from',
  'func',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'is',
  'lambda',
  'let',
  'match',
  'namespace',
  'new',
  'nil',
  'none',
  'None',
  'not',
  'null',
  'of',
  'or',
  'package',
  'private',
  'protected',
  'public',
  'raise',
  'return',
  'self',
  'static',
  'struct',
  'super',
  'switch',
  'this',
  'throw',
  'trait',
  'true',
  'false',
  'True',
  'False',
  'try',
  'type',
  'typeof',
  'undefined',
  'use',
  'var',
  'void',
  'while',
  'with',
  'yield',
  'val',
  'when',
  'object',
  'override',
  'suspend',
  'data',
]);

const LITERALS = new Set([
  'true',
  'false',
  'null',
  'undefined',
  'None',
  'True',
  'False',
  'nil',
]);

const HASH_COMMENT_LANGUAGES = new Set(['python', 'shell', 'yaml', 'ruby']);
const SLASH_COMMENT_LANGUAGES = new Set([
  'javascript',
  'typescript',
  'java',
  'kotlin',
  'swift',
  'c',
  'cpp',
  'csharp',
  'go',
  'rust',
  'json',
  'css',
]);

export function highlightLine(
  line: string,
  language: string,
): HighlightToken[] {
  const lang = (language || '').toLowerCase();
  const tokens: HighlightToken[] = [];
  let index = 0;
  let plainStart = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) {
      tokens.push({text: line.slice(plainStart, end), kind: 'plain'});
    }
  };
  const push = (text: string, kind: HighlightKind, end: number) => {
    flushPlain(index);
    tokens.push({text, kind});
    index = end;
    plainStart = end;
  };

  while (index < line.length) {
    const char = line[index];

    // Comments
    if (HASH_COMMENT_LANGUAGES.has(lang) && char === '#') {
      push(line.slice(index), 'comment', line.length);
      break;
    }
    if (
      SLASH_COMMENT_LANGUAGES.has(lang) &&
      char === '/' &&
      line[index + 1] === '/'
    ) {
      push(line.slice(index), 'comment', line.length);
      break;
    }
    if (
      SLASH_COMMENT_LANGUAGES.has(lang) &&
      char === '/' &&
      line[index + 1] === '*'
    ) {
      const end = line.indexOf('*/', index + 2);
      const stop = end === -1 ? line.length : end + 2;
      push(line.slice(index, stop), 'comment', stop);
      continue;
    }

    // Strings
    if (char === '"' || char === "'" || char === '`') {
      let cursor = index + 1;
      while (cursor < line.length) {
        if (line[cursor] === '\\') {
          cursor += 2;
          continue;
        }
        if (line[cursor] === char) {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      push(
        line.slice(index, Math.min(cursor, line.length)),
        'string',
        Math.min(cursor, line.length),
      );
      continue;
    }

    // Numbers
    if (/[0-9]/.test(char) && !/[A-Za-z_$]/.test(line[index - 1] ?? '')) {
      const match =
        /^(0x[0-9a-fA-F]+|0b[01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
          line.slice(index),
        );
      if (match) {
        push(match[0], 'number', index + match[0].length);
        continue;
      }
    }

    // Identifiers / keywords
    if (/[A-Za-z_$]/.test(char)) {
      const match = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(line.slice(index));
      const word = match ? match[0] : char;
      if (LITERALS.has(word)) {
        push(word, 'literal', index + word.length);
        continue;
      }
      if (KEYWORDS.has(word)) {
        push(word, 'keyword', index + word.length);
        continue;
      }
      index += word.length;
      continue;
    }

    index += 1;
  }

  flushPlain(line.length);
  return tokens;
}
