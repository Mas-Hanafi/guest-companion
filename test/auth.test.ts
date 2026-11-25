import { describe, expect, it } from 'vitest';
import { generateQrToken, isPlausibleToken, safeEqual, signCookie, verifyCookie } from '../src/lib/auth';

const SECRET = 'test-secret-do-not-use';

describe('safeEqual', () => {
  it('true for equal, false for different, false for different length', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
    expect(safeEqual('', 'x')).toBe(false);
  });
});

describe('cookies', () => {
  it('verifyCookie returns payload for a valid signature', () => {
    const c = signCookie('admin:1700000000', SECRET);
    expect(verifyCookie(c, SECRET)).toBe('admin:1700000000');
  });

  it('rejects tampered payload, tampered signature, wrong secret, and malformed values', () => {
    const c = signCookie('admin:1700000000', SECRET);
    const [p, sig] = c.split('.');
    const forgedPayload = `${Buffer.from('admin:9999999999').toString('base64url')}.${sig}`;
    expect(verifyCookie(forgedPayload, SECRET)).toBeNull();
    expect(verifyCookie(`${p}.${sig.slice(0, -2)}AA`, SECRET)).toBeNull();
    expect(verifyCookie(c, 'another-secret')).toBeNull();
    for (const bad of ['', 'abc', 'a.b.c', '.', `${p}.`, `.${sig}`]) {
      expect(verifyCookie(bad, SECRET)).toBeNull();
    }
  });
});

describe('qr tokens', () => {
  it('generateQrToken is URL-safe, >=22 chars, and unique across 1000 calls', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const t = generateQrToken();
      expect(t.length).toBeGreaterThanOrEqual(22);
      expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
      seen.add(t);
    }
    expect(seen.size).toBe(1000);
  });

  it('isPlausibleToken rejects short or non-URL-safe strings', () => {
    expect(isPlausibleToken(generateQrToken())).toBe(true);
    for (const bad of ['', 'short', 'a'.repeat(21), 'a'.repeat(65), `${'a'.repeat(22)}!`, `${'a'.repeat(22)} `, '../../etc/passwd']) {
      expect(isPlausibleToken(bad)).toBe(false);
    }
  });
});
