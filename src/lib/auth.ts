import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { QR_TOKEN_MIN_LENGTH } from './constants';

/** Perbandingan waktu-konstan; aman untuk panjang berbeda (keduanya di-hash dulu). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

function hmac(payloadB64: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

/** Nilai cookie bertanda tangan: `<payload base64url>.<hmac base64url>`. */
export function signCookie(payload: string, secret: string): string {
  const p = Buffer.from(payload, 'utf8').toString('base64url');
  return `${p}.${hmac(p, secret)}`;
}

/** Mengembalikan payload bila tanda tangan sah, selain itu null. */
export function verifyCookie(value: string, secret: string): string | null {
  const parts = value.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  if (!safeEqual(parts[1], hmac(parts[0], secret))) return null;
  return Buffer.from(parts[0], 'base64url').toString('utf8');
}

/** Token QR acak, URL-safe, 32 karakter (192 bit). */
export function generateQrToken(): string {
  return randomBytes(24).toString('base64url');
}

const TOKEN_RE = new RegExp(`^[A-Za-z0-9_-]{${QR_TOKEN_MIN_LENGTH},64}$`);

/** Pemeriksaan bentuk saja, sebelum menyentuh database. */
export function isPlausibleToken(t: string): boolean {
  return TOKEN_RE.test(t);
}
