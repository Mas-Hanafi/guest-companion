import { describe, expect, it } from 'vitest';
import { checkRateLimit } from '../src/lib/rateLimit';
import { makeRow } from './factories';

const NOW = new Date('2026-11-25T03:00:00.000Z');
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

describe('checkRateLimit', () => {
  it('allows when history is empty', () => {
    expect(checkRateLimit([], 'clean_room', NOW)).toEqual({ allowed: true });
  });

  it('blocks same type while one is sent or accepted (open_exists)', () => {
    for (const status of ['sent', 'accepted'] as const) {
      const history = [makeRow({ type: 'clean_room', status, createdAt: minutesAgo(5) })];
      expect(checkRateLimit(history, 'clean_room', NOW)).toEqual({ allowed: false, reason: 'open_exists' });
    }
  });

  it('an open request older than an hour still blocks (open_exists)', () => {
    const history = [makeRow({ type: 'extra_bed', status: 'accepted', createdAt: minutesAgo(300) })];
    expect(checkRateLimit(history, 'extra_bed', NOW)).toEqual({ allowed: false, reason: 'open_exists' });
  });

  it('done and failed free the slot', () => {
    for (const status of ['done', 'failed'] as const) {
      const history = [makeRow({ type: 'clean_room', status, createdAt: minutesAgo(5) })];
      expect(checkRateLimit(history, 'clean_room', NOW)).toEqual({ allowed: true });
    }
  });

  it('a different type is allowed while another is open', () => {
    const history = [makeRow({ type: 'clean_room', status: 'sent', createdAt: minutesAgo(5) })];
    expect(checkRateLimit(history, 'extra_towel', NOW)).toEqual({ allowed: true });
  });

  it('blocks the 11th request within an hour (hourly_limit)', () => {
    const ten = Array.from({ length: 10 }, (_, i) =>
      makeRow({ type: 'change_linen', status: 'done', createdAt: minutesAgo(i + 1) }),
    );
    expect(checkRateLimit(ten, 'clean_room', NOW)).toEqual({ allowed: false, reason: 'hourly_limit' });
    expect(checkRateLimit(ten.slice(0, 9), 'clean_room', NOW)).toEqual({ allowed: true });
  });

  it('failed requests do not count toward the hourly limit', () => {
    const ten = Array.from({ length: 10 }, (_, i) =>
      makeRow({ type: 'change_linen', status: 'failed', createdAt: minutesAgo(i + 1) }),
    );
    expect(checkRateLimit(ten, 'clean_room', NOW)).toEqual({ allowed: true });
  });

  it('requests older than one hour are not counted toward the hourly limit', () => {
    const old = Array.from({ length: 12 }, () => makeRow({ status: 'done', createdAt: minutesAgo(90) }));
    expect(checkRateLimit(old, 'clean_room', NOW)).toEqual({ allowed: true });
  });
});
