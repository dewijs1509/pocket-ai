import {
  classifyModelFit,
  estimateMemoryBytes,
  gpuAccelerationLabel,
  quantLabelFromFilename,
} from '../hardware';
import type {HardwareProfile} from '../hardware';
import {
  extractErrorMessage,
  formatBytes,
  formatDuration,
  formatNumber,
  formatRelative,
  simpleHash,
  truncate,
} from '../../../utils/pocketFormat';
import {highlightLine} from '../../../utils/pocketHighlight';

const profile = (
  overrides: Partial<HardwareProfile> = {},
): HardwareProfile => ({
  platform: 'ios',
  deviceName: 'Test iPhone',
  modelLabel: 'iPhone',
  osVersion: '19',
  totalRamBytes: 8 * 1024 ** 3,
  availableRamBytes: 3 * 1024 ** 3,
  freeStorageBytes: 64 * 1024 ** 3,
  cpuCores: 6,
  chipset: 'A18',
  gpuLabel: 'Apple GPU',
  gpuBackend: 'Metal',
  hardwareAcceleration: 'test',
  ...overrides,
});

describe('pocket hardware fit estimates', () => {
  it('labels quantization from filenames', () => {
    expect(quantLabelFromFilename('model-Q4_K_M.gguf')).toBe('Q4_K_M');
    expect(quantLabelFromFilename('llama-q8_0.gguf')).toBe('Q8_0');
    expect(quantLabelFromFilename('model-f16.gguf')).toBe('F16');
    expect(quantLabelFromFilename('model.gguf')).toBeUndefined();
  });

  it('returns unknown when device memory is unavailable', () => {
    const estimate = classifyModelFit(
      {sizeBytes: 1024},
      profile({totalRamBytes: null}),
    );
    expect(estimate.verdict).toBe('unknown');
    expect(estimate.estimatedMemoryBytes).toBeNull();
  });

  it('rates small, medium and too-large models conservatively', () => {
    const small = classifyModelFit({sizeBytes: 1024 ** 3}, profile());
    expect(small.verdict).toBe('good');
    expect(small.label).toBe('Geschikt');
    expect(small.estimatedMemoryBytes).toBeGreaterThan(1024 ** 3);
    expect(small.recommendedContextTokens).not.toBeNull();
    expect(small.assumptions).toMatch(/Schatting/);

    const limited = classifyModelFit({sizeBytes: 4.2 * 1024 ** 3}, profile());
    expect(['limited', 'not_recommended']).toContain(limited.verdict);

    const huge = classifyModelFit({sizeBytes: 14 * 1024 ** 3}, profile());
    expect(huge.verdict).toBe('not_recommended');
    expect(huge.recommendedContextTokens).toBeNull();
  });

  it('flags insufficient storage and Android weights overhead', () => {
    const noStorage = classifyModelFit(
      {sizeBytes: 1024 ** 3},
      profile({freeStorageBytes: 100}),
    );
    expect(noStorage.storageFits).toBe(false);
    expect(noStorage.verdict).toBe('not_recommended');
    expect(estimateMemoryBytes(1024 ** 3, 4096, 'android')).toBeGreaterThan(
      estimateMemoryBytes(1024 ** 3, 4096, 'ios'),
    );
    expect(gpuAccelerationLabel('ios')).toMatch(/Metal/);
    expect(gpuAccelerationLabel('android')).toMatch(/OpenCL/);
  });
});

describe('pocket formatting and highlighting', () => {
  it('formats bytes, durations, numbers, dates and errors', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(null)).toBe('—');
    expect(formatDuration(500)).toBe('500 ms');
    expect(formatDuration(1500)).toBe('1.5 s');
    expect(formatDuration(65000)).toBe('1 min 5 s');
    expect(formatNumber(1234.5, 1)).toMatch(/1.234,5|1,234.5/);
    expect(formatRelative(0)).toBe('—');
    expect(formatRelative(Date.now() - 5 * 60000)).toMatch(/min geleden/);
    expect(truncate('een lange tekst', 8)).toBe('een lan…');
    expect(extractErrorMessage(new Error('boem'))).toBe('boem');
    expect(extractErrorMessage('tekst')).toBe('tekst');
    expect(simpleHash('pocket')).toBe(simpleHash('pocket'));
    expect(simpleHash('pocket')).not.toBe(simpleHash('pocket!'));
  });

  it('highlights comments, strings, numbers, keywords and literals', () => {
    const tokens = highlightLine('const x = "hi"; // comment', 'typescript');
    expect(tokens).toEqual(
      expect.arrayContaining([
        {text: 'const', kind: 'keyword'},
        {text: '"hi"', kind: 'string'},
        {text: '// comment', kind: 'comment'},
      ]),
    );
    expect(tokens.map(token => token.text).join('')).toBe(
      'const x = "hi"; // comment',
    );
    expect(highlightLine('# comment', 'python')).toEqual([
      {text: '# comment', kind: 'comment'},
    ]);
    expect(highlightLine('return 42 true', 'javascript')).toEqual(
      expect.arrayContaining([
        {text: 'return', kind: 'keyword'},
        {text: '42', kind: 'number'},
        {text: 'true', kind: 'literal'},
      ]),
    );
  });
});
