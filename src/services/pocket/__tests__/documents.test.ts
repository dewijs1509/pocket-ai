import {strToU8} from 'fflate';

import {
  buildChunks,
  bytesToBase64,
  chunkText,
  decodeWavToPcm16Base64,
  detectDocumentKind,
  extractPdfContentText,
  extractTextFromBase64,
  fileExtension,
  isTextExtractable,
  kindLabel,
  makePreview,
  searchChunks,
  splitPcm16Base64,
  stripCodeFence,
  tokenizeQuery,
} from '../documents';
import type {PocketDocument} from '../types';

function makeWav(
  samples: Int16Array,
  sampleRate = 16000,
  channels = 1,
): Uint8Array {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i += 1) {
      view.setUint8(offset + i, tag.charCodeAt(i));
    }
  };
  writeTag(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeTag(8, 'WAVE');
  writeTag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeTag(36, 'data');
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, samples[i], true);
  }
  return new Uint8Array(buffer);
}

function makeDoc(id: string, name: string, text: string): PocketDocument {
  return {
    id,
    name,
    kind: 'text',
    mime: 'text/plain',
    uri: `/docs/${id}`,
    sizeBytes: text.length,
    addedAt: 1,
    chunkCount: 1,
    preview: '',
    tags: [],
    text,
    charCount: text.length,
    source: 'import',
  };
}

describe('pocket document helpers', () => {
  it('detects document kinds from extension and mime type', () => {
    expect(detectDocumentKind('notes.md')).toBe('markdown');
    expect(detectDocumentKind('data.json', 'application/json')).toBe('json');
    expect(detectDocumentKind('table.csv')).toBe('csv');
    expect(detectDocumentKind('main.ts')).toBe('code');
    expect(detectDocumentKind('scan.pdf')).toBe('pdf');
    expect(detectDocumentKind('photo.jpg')).toBe('image');
    expect(detectDocumentKind('clip.wav')).toBe('audio');
    expect(detectDocumentKind('readme.txt')).toBe('text');
    expect(detectDocumentKind('unknown.xyz')).toBe('other');
    expect(detectDocumentKind('blob', 'image/png')).toBe('image');
    expect(fileExtension('archive.tar.gz')).toBe('gz');
    expect(isTextExtractable('pdf')).toBe(true);
    expect(isTextExtractable('image')).toBe(false);
    expect(kindLabel('markdown')).toBe('Markdown');
    expect(kindLabel('audio')).toBe('Audio');
  });

  it('extracts UTF-8 text, strips BOM and warns for unsupported kinds', () => {
    const text = strToU8('\uFEFFHallo POCKET');
    const result = extractTextFromBase64(bytesToBase64(text), 'note.txt');
    expect(result.text).toBe('Hallo POCKET');
    expect(result.warning).toBeUndefined();

    const image = extractTextFromBase64(bytesToBase64(strToU8('x')), 'a.png');
    expect(image.text).toBe('');
    expect(image.warning).toMatch(/OCR/);

    const wav = extractTextFromBase64(
      bytesToBase64(new Uint8Array([1])),
      'a.wav',
    );
    expect(wav.warning).toMatch(/Whisper/);

    const mp3 = extractTextFromBase64(
      bytesToBase64(new Uint8Array([1])),
      'a.mp3',
    );
    expect(mp3.warning).toMatch(/WAV/);
  });

  it('extracts literal, array and hex text operators from PDF content', () => {
    const content = [
      'BT',
      '/F1 12 Tf',
      '(Hello) Tj',
      '[(Pocket) -20 (AI)] TJ',
      '<4869> Tj',
      'ET',
    ].join('\n');
    const extracted = extractPdfContentText(content);
    expect(extracted).toContain('Hello');
    expect(extracted).toContain('PocketAI');
    expect(extracted).toContain('Hi');
    expect(extractPdfContentText('just image data')).toBe('');
  });

  it('chunks long text within the size budget and keeps overlap context', () => {
    const paragraph = Array.from(
      {length: 80},
      (_, i) => `zin ${i} met tekst.`,
    ).join(' ');
    const chunks = chunkText(`${paragraph}\n\n${paragraph}`, 300, 40);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(300);
    }
    expect(chunkText('   ')).toEqual([]);
    expect(chunkText('kort')).toEqual(['kort']);
  });

  it('builds chunks and ranks lexical search hits deterministically', () => {
    const docA = makeDoc(
      'a',
      'fotografie.md',
      'Belichting en ISO bepalen de foto. Diafragma regelt scherptediepte.',
    );
    const docB = makeDoc(
      'b',
      'koken.md',
      'Pasta koken met zout. Fotografie staat hier niet in.',
    );
    const chunks = [...buildChunks(docA), ...buildChunks(docB)];
    const hits = searchChunks(chunks, 'fotografie ISO', 2);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].chunk.docId).toBe('a');
    expect(searchChunks(chunks, 'de het', 2)).toEqual([]);
    expect(tokenizeQuery('De Fotografie, EN iso!')).toEqual([
      'fotografie',
      'iso',
    ]);
    expect(buildChunks(makeDoc('c', 'leeg.txt', '   '))).toEqual([]);
    expect(makePreview('  veel   spaties  ', 8)).toBe('veel spa');
  });

  it('decodes 16 kHz mono WAV to PCM16 base64 and splits it', () => {
    const input = new Int16Array([0, 1000, -1000, 32767, -32768, 500]);
    const decoded = decodeWavToPcm16Base64(makeWav(input, 16000, 1));
    expect(decoded.sampleRate).toBe(16000);
    expect(decoded.durationMs).toBe(0);
    const pcm = Buffer.from(decoded.pcmBase64, 'base64');
    expect(pcm.length).toBe(input.length * 2);
    expect(pcm.readInt16LE(0)).toBe(0);
    expect(pcm.readInt16LE(2)).toBe(1000);
    expect(pcm.readInt16LE(4)).toBe(-1000);

    // Resampling from 32 kHz halves the frame count.
    const stereo = new Int16Array([100, 100, 200, 200, 300, 300, 400, 400]);
    const resampled = decodeWavToPcm16Base64(makeWav(stereo, 32000, 2));
    const out = Buffer.from(resampled.pcmBase64, 'base64');
    expect(out.length).toBe(4);

    const split = splitPcm16Base64(decoded.pcmBase64, 0.0002);
    expect(split.length).toBeGreaterThan(1);
    expect(Buffer.from(split[0], 'base64').length % 2).toBe(0);
  });

  it('rejects invalid or compressed WAV input with readable errors', () => {
    expect(() => decodeWavToPcm16Base64(new Uint8Array(10))).toThrow(
      /te klein/,
    );
    const invalid = new Uint8Array(64);
    expect(() => decodeWavToPcm16Base64(invalid)).toThrow(/geen geldig WAV/);
  });

  it('strips markdown code fences', () => {
    expect(stripCodeFence('```ts\nconst a = 1;\n```')).toBe('const a = 1;');
    expect(stripCodeFence('plain')).toBe('plain');
  });
});
