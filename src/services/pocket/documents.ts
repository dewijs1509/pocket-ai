import {inflateSync, strFromU8} from 'fflate';
import {fromByteArray, toByteArray} from 'base64-js';

import type {
  DocumentChunk,
  DocumentKind,
  DocumentSearchHit,
  PocketDocument,
} from './types';

/**
 * Local document processing.
 *
 * Text formats are parsed directly. PDF support is intentionally a lightweight
 * best-effort extractor: it reads uncompressed and FlateDecode content streams
 * and literal/hex text operators. It does not perform OCR and cannot decode
 * every embedded font encoding. When extraction is incomplete the document is
 * still stored and the UI says so.
 */

const TEXT_EXTENSIONS = new Set([
  'txt',
  'log',
  'ini',
  'conf',
  'yaml',
  'yml',
  'toml',
  'xml',
  'html',
  'htm',
  'css',
  'scss',
  'sql',
  'sh',
  'env',
]);

const CODE_EXTENSIONS = new Set([
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'java',
  'kt',
  'kts',
  'swift',
  'm',
  'mm',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'go',
  'rs',
  'rb',
  'php',
  'dart',
  'vue',
  'svelte',
  'jsonc',
]);

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'heic',
  'bmp',
]);
const AUDIO_EXTENSIONS = new Set([
  'wav',
  'mp3',
  'm4a',
  'aac',
  'ogg',
  'flac',
  'opus',
]);

export function fileExtension(name: string): string {
  const clean = name.split('?')[0].split('#')[0];
  const index = clean.lastIndexOf('.');
  return index >= 0 ? clean.slice(index + 1).toLowerCase() : '';
}

export function detectDocumentKind(name: string, mime = ''): DocumentKind {
  const ext = fileExtension(name);
  const lowerMime = mime.toLowerCase();
  if (ext === 'pdf' || lowerMime === 'application/pdf') {
    return 'pdf';
  }
  if (
    ext === 'md' ||
    ext === 'markdown' ||
    ext === 'mdx' ||
    lowerMime === 'text/markdown'
  ) {
    return 'markdown';
  }
  if (ext === 'json' || lowerMime === 'application/json') {
    return 'json';
  }
  if (ext === 'csv' || ext === 'tsv' || lowerMime === 'text/csv') {
    return 'csv';
  }
  if (
    CODE_EXTENSIONS.has(ext) ||
    lowerMime.includes('javascript') ||
    lowerMime.includes('typescript')
  ) {
    return 'code';
  }
  if (IMAGE_EXTENSIONS.has(ext) || lowerMime.startsWith('image/')) {
    return 'image';
  }
  if (AUDIO_EXTENSIONS.has(ext) || lowerMime.startsWith('audio/')) {
    return 'audio';
  }
  if (
    TEXT_EXTENSIONS.has(ext) ||
    lowerMime.startsWith('text/') ||
    TEXT_EXTENSIONS.has(lowerMime)
  ) {
    return 'text';
  }
  return 'other';
}

export function isTextExtractable(kind: DocumentKind): boolean {
  return (
    kind === 'text' ||
    kind === 'markdown' ||
    kind === 'json' ||
    kind === 'csv' ||
    kind === 'code' ||
    kind === 'pdf'
  );
}

export function kindLabel(kind: DocumentKind): string {
  switch (kind) {
    case 'text':
      return 'Tekst';
    case 'markdown':
      return 'Markdown';
    case 'json':
      return 'JSON';
    case 'csv':
      return 'CSV';
    case 'code':
      return 'Code';
    case 'pdf':
      return 'PDF';
    case 'image':
      return 'Afbeelding';
    case 'audio':
      return 'Audio';
    default:
      return 'Bestand';
  }
}

// ---------------------------------------------------------------------------
// PDF text extraction (best effort)
// ---------------------------------------------------------------------------

function streamBytesFromLatin1(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index) & 0xff;
  }
  return bytes;
}

const PDF_WIN_ANSI_EXTRA: Record<number, string> = {
  0x80: '€',
  0x82: '‚',
  0x83: 'ƒ',
  0x84: '„',
  0x85: '…',
  0x86: '†',
  0x87: '‡',
  0x88: 'ˆ',
  0x89: '‰',
  0x8a: 'Š',
  0x8b: '‹',
  0x8c: 'Œ',
  0x8e: 'Ž',
  0x91: '‘',
  0x92: '’',
  0x93: '“',
  0x94: '”',
  0x95: '•',
  0x96: '–',
  0x97: '—',
  0x98: '˜',
  0x99: '™',
  0x9a: 'š',
  0x9b: '›',
  0x9c: 'œ',
  0x9e: 'ž',
  0x9f: 'Ÿ',
};

function decodePdfBytes(bytes: number[]): string {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let output = '';
    for (let index = 2; index + 1 < bytes.length; index += 2) {
      const code = (bytes[index] << 8) | bytes[index + 1];
      output += code === 0 ? ' ' : String.fromCharCode(code);
    }
    return output;
  }
  let output = '';
  for (const byte of bytes) {
    if (byte === 0) {
      continue;
    }
    output += PDF_WIN_ANSI_EXTRA[byte] ?? String.fromCharCode(byte);
  }
  return output;
}

function parseLiteralPdfString(raw: string): string {
  const bytes: number[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (char !== '\\') {
      bytes.push(raw.charCodeAt(index) & 0xff);
      continue;
    }
    index += 1;
    if (index >= raw.length) {
      break;
    }
    const next = raw[index];
    const simpleEscapes: Record<string, number> = {
      n: 10,
      r: 13,
      t: 9,
      b: 8,
      f: 12,
      '(': 40,
      ')': 41,
      '\\': 92,
    };
    if (next in simpleEscapes) {
      bytes.push(simpleEscapes[next]);
    } else if (next === '\r' || next === '\n') {
      if (next === '\r' && raw[index + 1] === '\n') {
        index += 1;
      }
    } else if (next >= '0' && next <= '7') {
      let octal = next;
      while (
        octal.length < 3 &&
        raw[index + 1] >= '0' &&
        raw[index + 1] <= '7'
      ) {
        index += 1;
        octal += raw[index];
      }
      bytes.push(parseInt(octal, 8));
    } else {
      bytes.push(next.charCodeAt(0) & 0xff);
    }
  }
  return decodePdfBytes(bytes);
}

function parseHexPdfString(raw: string): string {
  const clean = raw.replace(/[^0-9a-fA-F]/g, '');
  const padded = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes: number[] = [];
  for (let index = 0; index + 1 < padded.length; index += 2) {
    bytes.push(parseInt(padded.slice(index, index + 2), 16));
  }
  return decodePdfBytes(bytes);
}

function decodePdfStringsInArray(arrayBody: string): string {
  let output = '';
  let index = 0;
  while (index < arrayBody.length) {
    const char = arrayBody[index];
    if (char === '(') {
      let depth = 1;
      let end = index + 1;
      while (end < arrayBody.length && depth > 0) {
        if (arrayBody[end] === '\\') {
          end += 2;
          continue;
        }
        if (arrayBody[end] === '(') {
          depth += 1;
        } else if (arrayBody[end] === ')') {
          depth -= 1;
        }
        end += 1;
      }
      output += parseLiteralPdfString(
        arrayBody.slice(index + 1, Math.max(index + 1, end - 1)),
      );
      index = end;
      continue;
    }
    if (char === '<' && arrayBody[index + 1] !== '<') {
      const end = arrayBody.indexOf('>', index + 1);
      if (end === -1) {
        break;
      }
      output += parseHexPdfString(arrayBody.slice(index + 1, end));
      index = end + 1;
      continue;
    }
    const numberMatch = /^-?\d+(?:\.\d+)?/.exec(arrayBody.slice(index));
    if (numberMatch) {
      const value = Number(numberMatch[0]);
      if (Number.isFinite(value) && value < -120) {
        output += ' ';
      }
      index += numberMatch[0].length;
      continue;
    }
    index += 1;
  }
  return output;
}

/** Extract text operators from one decoded PDF content stream. */
export function extractPdfContentText(content: string): string {
  if (
    !content.includes('BT') &&
    !content.includes('Tj') &&
    !content.includes('TJ')
  ) {
    return '';
  }

  let working = content.replace(/\bT\*|\bTd\b|\bTD\b|\bET\b|\bBT\b/g, '\n');
  const pieces: string[] = [];

  // TJ arrays: [(Hel) -20 (lo)] TJ
  working = working.replace(/\[([^\]]*)\]\s*TJ/g, (_match, body: string) => {
    pieces.push(decodePdfStringsInArray(body));
    return '\n';
  });

  // Remaining literal strings with Tj / ' / " operators.
  working = working.replace(
    /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")/g,
    (_match, body: string) => {
      pieces.push(parseLiteralPdfString(body));
      return '\n';
    },
  );

  // Hex strings with Tj / ' / " operators.
  working.replace(
    /<([0-9a-fA-F\s]+)>\s*(?:Tj|'|")/g,
    (_match, body: string) => {
      pieces.push(parseHexPdfString(body));
      return '\n';
    },
  );

  return pieces
    .join(' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Best-effort PDF text extraction. Supports uncompressed and FlateDecode
 * content streams with simple text operators. Returns '' for scanned PDFs,
 * encrypted PDFs and unsupported font encodings.
 */
export function extractPdfText(bytes: Uint8Array): string {
  const raw = strFromU8(bytes, true);
  const pieces: string[] = [];
  const streamToken = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  let processed = 0;

  while ((match = streamToken.exec(raw)) !== null && processed < 512) {
    const streamStart = match.index + match[0].length;
    const end = raw.indexOf('endstream', streamStart);
    if (end === -1) {
      break;
    }
    streamToken.lastIndex = end + 'endstream'.length;
    const dictionaryStart = raw.lastIndexOf('<<', match.index);
    const dictionary = raw.slice(
      dictionaryStart >= 0 ? dictionaryStart : Math.max(0, match.index - 500),
      match.index,
    );
    const isImage = /\/Subtype\s*\/Image|\/Image\b/.test(dictionary);
    const isFont = /\/FontFile|\/Length1\b/.test(dictionary);
    const isFlate = /\/FlateDecode/.test(dictionary);
    if (isImage || isFont) {
      continue;
    }
    processed += 1;

    let contentBytes = streamBytesFromLatin1(raw.slice(streamStart, end));
    // Trim the EOL that precedes `endstream`.
    let byteLength = contentBytes.length;
    while (
      byteLength > 0 &&
      (contentBytes[byteLength - 1] === 10 ||
        contentBytes[byteLength - 1] === 13)
    ) {
      byteLength -= 1;
    }
    contentBytes = contentBytes.subarray(0, byteLength);

    let decoded = '';
    if (isFlate) {
      try {
        decoded = strFromU8(inflateSync(contentBytes), true);
      } catch {
        continue;
      }
    } else {
      decoded = strFromU8(contentBytes, true);
    }

    const text = extractPdfContentText(decoded);
    if (text.length > 0) {
      pieces.push(text);
    }
  }

  return pieces
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function base64ToBytes(base64: string): Uint8Array {
  return toByteArray(base64);
}

export function bytesToBase64(bytes: Uint8Array): string {
  return fromByteArray(bytes);
}

/** Decode a base64 file into text for text-based formats. */
export function extractTextFromBase64(
  base64: string,
  name: string,
  mime = '',
): {text: string; warning?: string} {
  const kind = detectDocumentKind(name, mime);
  const bytes = base64ToBytes(base64);
  if (kind === 'pdf') {
    const text = extractPdfText(bytes);
    return {
      text,
      warning:
        text.length === 0
          ? 'Geen tekstlaag gevonden. Dit kan een gescande of versleutelde PDF zijn; OCR is niet beschikbaar.'
          : 'PDF-tekst is lokaal geëxtraheerd. Bijzondere lettertypen kunnen onvolledig zijn.',
    };
  }
  if (kind === 'image') {
    return {
      text: '',
      warning:
        'OCR is lokaal niet beschikbaar. Gebruik een vision-model in Chat om de afbeelding te analyseren.',
    };
  }
  if (kind === 'audio') {
    return {
      text: '',
      warning:
        fileExtension(name) === 'wav'
          ? 'WAV-bestand geïmporteerd. Transcribeer het in Voice Studio met een lokaal Whisper-model.'
          : 'Alleen WAV-audio kan lokaal worden gedecodeerd. Converteer ander audio naar WAV (16-bit PCM).',
    };
  }
  if (!isTextExtractable(kind)) {
    return {
      text: '',
      warning: 'Dit bestandstype wordt niet als tekst ondersteund.',
    };
  }
  let text = strFromU8(bytes);
  // Strip a UTF-8 BOM if present.
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  return {text};
}

// ---------------------------------------------------------------------------
// Chunking and lexical retrieval
// ---------------------------------------------------------------------------

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .trim();
}

export function makePreview(text: string, max = 220): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max);
}

/**
 * Split text into overlapping chunks, preferring paragraph and sentence
 * boundaries. Every chunk keeps its character offsets out of scope: callers
 * cite the document name and 1-based chunk index.
 */
export function chunkText(
  text: string,
  maxChars = 900,
  overlapChars = 120,
): string[] {
  const clean = normalizeText(text);
  if (clean.length === 0) {
    return [];
  }
  if (clean.length <= maxChars) {
    return [clean];
  }

  const paragraphs = clean
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.trim().length > 0) {
      chunks.push(current.trim());
    }
  };

  const pushLongParagraph = (paragraph: string) => {
    let start = 0;
    while (start < paragraph.length) {
      let end = Math.min(paragraph.length, start + maxChars);
      if (end < paragraph.length) {
        const window = paragraph.slice(start, end);
        const breakAt = Math.max(
          window.lastIndexOf('. '),
          window.lastIndexOf('! '),
          window.lastIndexOf('? '),
          window.lastIndexOf('\n'),
        );
        if (breakAt > maxChars * 0.45) {
          end = start + breakAt + 1;
        } else {
          const spaceAt = window.lastIndexOf(' ');
          if (spaceAt > maxChars * 0.6) {
            end = start + spaceAt;
          }
        }
      }
      chunks.push(paragraph.slice(start, end).trim());
      if (end >= paragraph.length) {
        break;
      }
      start = Math.max(start + 1, end - overlapChars);
    }
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length > maxChars) {
      flush();
      current = '';
      pushLongParagraph(paragraph);
      continue;
    }
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      flush();
      const tail = current.slice(-overlapChars);
      current =
        tail.trim().length > 0 ? `${tail.trim()}\n\n${paragraph}` : paragraph;
      if (current.length > maxChars) {
        // The overlap plus the new paragraph can exceed the budget; fall back
        // to the paragraph alone so every chunk stays within the limit.
        current = paragraph;
      }
    }
  }
  flush();
  return chunks;
}

export function buildChunks(doc: PocketDocument): DocumentChunk[] {
  if (!doc.text.trim()) {
    return [];
  }
  return chunkText(doc.text).map((text, index) => ({
    id: `${doc.id}:${index}`,
    docId: doc.id,
    docName: doc.name,
    index,
    text,
  }));
}

const STOPWORDS = new Set([
  'de',
  'het',
  'een',
  'en',
  'van',
  'in',
  'is',
  'dat',
  'op',
  'te',
  'voor',
  'met',
  'die',
  'niet',
  'zijn',
  'er',
  'maar',
  'om',
  'ook',
  'als',
  'dan',
  'aan',
  'of',
  'bij',
  'tot',
  'uit',
  'kan',
  'wat',
  'hoe',
  'waarom',
  'wie',
  'welke',
  'waar',
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'for',
  'with',
  'that',
  'this',
  'it',
  'as',
  'by',
  'at',
  'from',
  'what',
  'how',
  'why',
  'who',
  'which',
  'where',
  'does',
  'do',
  'can',
  'about',
]);

export function tokenizeQuery(text: string): string[] {
  const words = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9_]+/)
    .filter(word => word.length > 1 && !STOPWORDS.has(word));
  return Array.from(new Set(words));
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) {
    return 0;
  }
  let count = 0;
  let position = 0;
  while (position <= haystack.length) {
    const found = haystack.indexOf(needle, position);
    if (found === -1) {
      break;
    }
    count += 1;
    position = found + needle.length;
  }
  return count;
}

export function makeExcerpt(text: string, terms: string[], max = 260): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) {
    return flat;
  }
  const lower = flat.toLowerCase();
  const firstHit = terms
    .map(term => lower.indexOf(term))
    .filter(index => index >= 0)
    .sort((a, b) => a - b)[0];
  if (firstHit === undefined) {
    return `${flat.slice(0, max - 1)}…`;
  }
  const start = Math.max(0, firstHit - Math.floor(max * 0.35));
  const end = Math.min(flat.length, start + max);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

/**
 * Deterministic lexical retrieval. No embeddings, no network: term frequency
 * with a small length normalisation and a document-name bonus. It is a
 * retrieval aid, not a guarantee that a chunk answers the question.
 */
export function searchChunks(
  chunks: DocumentChunk[],
  query: string,
  topK = 4,
): DocumentSearchHit[] {
  const terms = tokenizeQuery(query);
  if (terms.length === 0 || chunks.length === 0) {
    return [];
  }
  const lowerQuery = terms.join(' ');
  const scored = chunks.map(chunk => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    for (const term of terms) {
      const tf = countOccurrences(lower, term);
      if (tf > 0) {
        score += 1 + Math.log2(tf);
      }
      if (chunk.docName.toLowerCase().includes(term)) {
        score += 0.8;
      }
    }
    if (lower.includes(lowerQuery)) {
      score += 1.5;
    }
    const lengthPenalty = 1 + Math.max(0, chunk.text.length - 1400) / 6000;
    return {
      chunk,
      score: score / lengthPenalty,
      excerpt: makeExcerpt(chunk.text, terms),
    };
  });

  return scored
    .filter(hit => hit.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.chunk.docId.localeCompare(b.chunk.docId) ||
        a.chunk.index - b.chunk.index,
    )
    .slice(0, topK);
}

// ---------------------------------------------------------------------------
// WAV decoding (for local Whisper transcription of imported audio)
// ---------------------------------------------------------------------------

export interface DecodedWav {
  pcmBase64: string;
  sampleRate: number;
  durationMs: number;
}

/**
 * Decode 8/16-bit PCM or 32-bit float WAV into 16 kHz mono signed 16-bit PCM
 * (base64). Throws a readable error for compressed WAV codecs.
 */
export function decodeWavToPcm16Base64(bytes: Uint8Array): DecodedWav {
  if (bytes.length < 44) {
    throw new Error('WAV-bestand is te klein of ongeldig.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset: number) =>
    String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') {
    throw new Error('Dit is geen geldig WAV-bestand.');
  }

  let offset = 12;
  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= bytes.length) {
    const chunkId = tag(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (chunkId === 'fmt ') {
      audioFormat = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = body;
      dataLength = Math.min(chunkSize, bytes.length - body);
      break;
    }
    offset = body + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || channels <= 0 || sampleRate <= 0) {
    throw new Error('WAV-header mist geldige audio-informatie.');
  }
  const isPcm = audioFormat === 1;
  const isFloat = audioFormat === 3;
  if (!isPcm && !isFloat) {
    throw new Error(
      'Alleen ongecomprimeerde PCM- of float-WAV wordt ondersteund.',
    );
  }
  if (![8, 16, 24, 32].includes(bitsPerSample)) {
    throw new Error(`WAV-bitsdiepte ${bitsPerSample} wordt niet ondersteund.`);
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameSize = bytesPerSample * channels;
  const frameCount = Math.floor(dataLength / frameSize);
  if (frameCount <= 0) {
    throw new Error('WAV-bestand bevat geen audioframes.');
  }

  // First mix down to mono float samples.
  const mono = new Float32Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      const at = dataOffset + frame * frameSize + channel * bytesPerSample;
      let sample = 0;
      if (isFloat && bitsPerSample === 32) {
        sample = view.getFloat32(at, true);
      } else if (bitsPerSample === 8) {
        sample = (bytes[at] - 128) / 128;
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(at, true) / 32768;
      } else if (bitsPerSample === 24) {
        let value = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
        if (value & 0x800000) {
          value -= 0x1000000;
        }
        sample = value / 8388608;
      } else {
        sample = view.getInt32(at, true) / 2147483648;
      }
      sum += Math.max(-1, Math.min(1, sample));
    }
    mono[frame] = sum / channels;
  }

  const targetRate = 16000;
  const targetLength = Math.max(
    1,
    Math.round((frameCount * targetRate) / sampleRate),
  );
  const output = new Uint8Array(targetLength * 2);
  const outputView = new DataView(output.buffer);
  const ratio = sampleRate / targetRate;
  for (let index = 0; index < targetLength; index += 1) {
    const sourcePosition = index * ratio;
    const left = Math.min(frameCount - 1, Math.floor(sourcePosition));
    const right = Math.min(frameCount - 1, left + 1);
    const fraction = sourcePosition - left;
    const value = mono[left] * (1 - fraction) + mono[right] * fraction;
    const clamped = Math.max(-1, Math.min(1, value));
    outputView.setInt16(
      index * 2,
      Math.max(-32768, Math.min(32767, Math.round(clamped * 32767))),
      true,
    );
  }

  return {
    pcmBase64: bytesToBase64(output),
    sampleRate: targetRate,
    durationMs: Math.round((targetLength / targetRate) * 1000),
  };
}

/** Split base64 PCM16 at 16 kHz into segments no longer than `seconds`. */
export function splitPcm16Base64(pcmBase64: string, seconds = 25): string[] {
  const bytes = base64ToBytes(pcmBase64);
  const segmentBytes = Math.max(2, Math.floor(seconds * 16000) * 2);
  // Keep segment boundaries on a 2-byte sample boundary.
  const aligned = segmentBytes - (segmentBytes % 2);
  const segments: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += aligned) {
    segments.push(
      bytesToBase64(
        bytes.subarray(offset, Math.min(bytes.length, offset + aligned)),
      ),
    );
  }
  return segments;
}

/** Strip markdown code fences (used for validation and prompts). */
export function stripCodeFence(value: string): string {
  const trimmed = value.trim();
  const match = /^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/.exec(trimmed);
  return match ? match[1] : trimmed;
}
