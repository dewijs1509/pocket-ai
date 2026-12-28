import {
  isGgufFilename,
  isGgufMagicBase64,
  nextModelCopyName,
  sanitizeModelFilename,
} from '../modelImport';

describe('pocket local model import helpers', () => {
  it('accepts only .gguf filenames case-insensitively', () => {
    expect(isGgufFilename('qwen2.5-3b-q4_k_m.gguf')).toBe(true);
    expect(isGgufFilename('MODEL.GGUF')).toBe(true);
    expect(isGgufFilename('model.gguf.bak')).toBe(false);
    expect(isGgufFilename('model.bin')).toBe(false);
    expect(isGgufFilename('')).toBe(false);
  });

  it('sanitises names and blocks path traversal', () => {
    expect(sanitizeModelFilename('qwen2.5-3b-q4_k_m.gguf')).toBe(
      'qwen2.5-3b-q4_k_m.gguf',
    );
    expect(sanitizeModelFilename('../../evil name.gguf')).toBe(
      'evil_name.gguf',
    );
    expect(sanitizeModelFilename('C:\\models\\Llama 3.gguf')).toBe(
      'Llama_3.gguf',
    );
    expect(sanitizeModelFilename('..')).toBe('model.gguf');
    expect(sanitizeModelFilename('model.bin')).toBe('model.bin.gguf');
    expect(sanitizeModelFilename('naam met spaties')).toBe(
      'naam_met_spaties.gguf',
    );
  });

  it('limits long filenames while keeping the extension', () => {
    const long = `${'a'.repeat(200)}.gguf`;
    const safe = sanitizeModelFilename(long);
    expect(safe.length).toBeLessThanOrEqual(120);
    expect(safe.endsWith('.gguf')).toBe(true);
  });

  it('creates unique copy names for conflicts', () => {
    expect(nextModelCopyName('model.gguf', 1)).toBe('model_1.gguf');
    expect(nextModelCopyName('model.Q4_K_M.gguf', 2)).toBe(
      'model.Q4_K_M_2.gguf',
    );
    expect(nextModelCopyName('other.bin', 3)).toBe('other.bin_3.gguf');
  });

  it('checks the base64 GGUF magic header', () => {
    expect(isGgufMagicBase64('R0dVRg==')).toBe(true);
    expect(isGgufMagicBase64('R0dVRg')).toBe(true);
    expect(isGgufMagicBase64(' R0dVRg==\n')).toBe(true);
    expect(isGgufMagicBase64('R0dVRh==')).toBe(false);
    expect(isGgufMagicBase64('')).toBe(false);
    expect(isGgufMagicBase64(null)).toBe(false);
  });
});
