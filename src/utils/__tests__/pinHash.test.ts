import {createPinHash, verifyPinHash, PIN_PBKDF2_ITERATIONS} from '../pinHash';
import {simpleHash} from '../pocketFormat';

describe('POCKET PIN hash', () => {
  const salt = 'test-salt-12345678';

  it('creates a salted PBKDF2 hash and verifies the right PIN only', async () => {
    const stored = await createPinHash('482913', salt);
    expect(stored).toMatch(/^pbkdf2\$60000\$test-salt-12345678\$[0-9a-f]{64}$/);
    expect(stored).not.toContain('482913');
    await expect(verifyPinHash('482913', stored)).resolves.toEqual({
      ok: true,
      needsUpgrade: false,
    });
    await expect(verifyPinHash('482914', stored)).resolves.toEqual({
      ok: false,
      needsUpgrade: false,
    });
  });

  it('uses a different hash for the same PIN with another salt', async () => {
    const first = await createPinHash('1234', 'salt-aaaaaaaa');
    const second = await createPinHash('1234', 'salt-bbbbbbbb');
    expect(first).not.toBe(second);
    await expect(verifyPinHash('1234', first)).resolves.toMatchObject({
      ok: true,
    });
    await expect(verifyPinHash('1234', second)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('accepts and flags legacy sha hashes for upgrade', async () => {
    const legacy = `sha:${simpleHash('pocket:2468')}`;
    await expect(verifyPinHash('2468', legacy)).resolves.toEqual({
      ok: true,
      needsUpgrade: true,
    });
    await expect(verifyPinHash('2469', legacy)).resolves.toEqual({
      ok: false,
      needsUpgrade: false,
    });
  });

  it('flags lower iteration counts for upgrade and rejects malformed hashes', async () => {
    const weak = await createPinHash('9999', salt, 5000);
    await expect(verifyPinHash('9999', weak)).resolves.toEqual({
      ok: true,
      needsUpgrade: true,
    });
    expect(PIN_PBKDF2_ITERATIONS).toBe(60000);
    await expect(verifyPinHash('9999', '')).resolves.toEqual({
      ok: false,
      needsUpgrade: false,
    });
    await expect(verifyPinHash('9999', 'pbkdf2$1$bad$00')).resolves.toEqual({
      ok: false,
      needsUpgrade: false,
    });
    await expect(verifyPinHash('9999', 'unknown:abc')).resolves.toEqual({
      ok: false,
      needsUpgrade: false,
    });
    await expect(createPinHash('1234', 'short')).rejects.toThrow('salt');
    await expect(createPinHash('1234', salt, 500)).rejects.toThrow('iteraties');
  });
});
