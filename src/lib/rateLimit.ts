import { MAX_PER_HOUR } from './constants';
import type { RequestRow, RequestType } from './types';

export type RateLimitResult = { allowed: true } | { allowed: false; reason: 'open_exists' | 'hourly_limit' };

const HOUR_MS = 60 * 60 * 1000;

/**
 * `history` = permintaan kamar itu (umur berapa pun, mis. 24 jam terakhir).
 * open_exists berlaku untuk semua baris; hourly_limit hanya menghitung 1 jam terakhir.
 * Baris `failed` tidak pernah memblokir.
 */
export function checkRateLimit(history: RequestRow[], type: RequestType, now: Date): RateLimitResult {
  const hasOpenOfSameType = history.some(
    (r) => r.type === type && (r.status === 'sent' || r.status === 'accepted'),
  );
  if (hasOpenOfSameType) return { allowed: false, reason: 'open_exists' };

  const cutoff = now.getTime() - HOUR_MS;
  const lastHour = history.filter((r) => r.status !== 'failed' && new Date(r.createdAt).getTime() > cutoff);
  if (lastHour.length >= MAX_PER_HOUR) return { allowed: false, reason: 'hourly_limit' };

  return { allowed: true };
}
