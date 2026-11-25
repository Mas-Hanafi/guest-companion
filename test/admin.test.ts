import { describe, expect, it } from 'vitest';
import { signCookie } from '../src/lib/auth';
import {
  ADMIN_COOKIE_MAX_AGE_S,
  isAdminAuthed,
  loginResponseFor,
  parseLogFilter,
  summarizeForLog,
} from '../src/lib/admin';
import { makeRow } from './factories';

const SECRET = 'cookie-secret-for-tests';
const PASSWORD = 'correct horse battery';
const NOW = new Date('2026-11-25T03:00:00.000Z');
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

describe('loginResponseFor', () => {
  it('rejects a wrong password without revealing which part failed', () => {
    const res = loginResponseFor('nope', PASSWORD, SECRET, NOW);
    expect(res).toEqual({ ok: false });
  });

  it('never accepts when the configured admin password is empty', () => {
    expect(loginResponseFor('', '', SECRET, NOW)).toEqual({ ok: false });
    expect(loginResponseFor('anything', '', SECRET, NOW)).toEqual({ ok: false });
  });

  it('returns a cookie that isAdminAuthed accepts', () => {
    const res = loginResponseFor(PASSWORD, PASSWORD, SECRET, NOW);
    expect(res.ok).toBe(true);
    if (res.ok) expect(isAdminAuthed(res.cookie, SECRET, NOW)).toBe(true);
  });
});

describe('isAdminAuthed', () => {
  const valid = () => {
    const res = loginResponseFor(PASSWORD, PASSWORD, SECRET, NOW);
    if (!res.ok) throw new Error('login failed in test setup');
    return res.cookie;
  };

  it('is false for missing, empty, garbage and tampered cookies', () => {
    expect(isAdminAuthed(undefined, SECRET, NOW)).toBe(false);
    expect(isAdminAuthed('', SECRET, NOW)).toBe(false);
    expect(isAdminAuthed('garbage', SECRET, NOW)).toBe(false);
    expect(isAdminAuthed(`${valid()}x`, SECRET, NOW)).toBe(false);
  });

  it('is false for the wrong secret', () => {
    expect(isAdminAuthed(valid(), 'another-secret', NOW)).toBe(false);
  });

  it('is false once the cookie has expired', () => {
    const later = new Date(NOW.getTime() + (ADMIN_COOKIE_MAX_AGE_S + 1) * 1000);
    expect(isAdminAuthed(valid(), SECRET, later)).toBe(false);
  });

  it('is still true just before expiry', () => {
    const almost = new Date(NOW.getTime() + (ADMIN_COOKIE_MAX_AGE_S - 5) * 1000);
    expect(isAdminAuthed(valid(), SECRET, almost)).toBe(true);
  });

  it('is false for a correctly signed cookie that is not an admin session', () => {
    expect(isAdminAuthed(signCookie('user:9999999999', SECRET), SECRET, NOW)).toBe(false);
    expect(isAdminAuthed(signCookie('admin:not-a-number', SECRET), SECRET, NOW)).toBe(false);
  });
});

describe('summarizeForLog', () => {
  it('flags late rows and computes wait minutes', () => {
    const rows = [
      makeRow({ status: 'sent', createdAt: minutesAgo(15) }),
      makeRow({ status: 'accepted', createdAt: minutesAgo(30), acceptedAt: minutesAgo(26) }),
      makeRow({ status: 'accepted', createdAt: minutesAgo(40), acceptedAt: minutesAgo(25) }),
    ];
    const out = summarizeForLog(rows, NOW);
    expect(out.map((o) => o.waitMin)).toEqual([15, 4, 15]);
    expect(out.map((o) => o.late)).toEqual([true, false, true]);
  });

  it('keeps the input order and the original rows', () => {
    const rows = [makeRow({ createdAt: minutesAgo(1) }), makeRow({ createdAt: minutesAgo(2) })];
    expect(summarizeForLog(rows, NOW).map((o) => o.row.id)).toEqual(rows.map((r) => r.id));
  });

  it('failed rows are listed but never late and have no wait', () => {
    const [item] = summarizeForLog([makeRow({ status: 'failed', createdAt: minutesAgo(90) })], NOW);
    expect(item.late).toBe(false);
    expect(item.waitMin).toBeNull();
  });
});

describe('parseLogFilter', () => {
  it('defaults to the last 7 days with no filters', () => {
    const f = parseLogFilter({}, NOW);
    expect(f).toEqual({ sinceIso: '2026-11-18T03:00:00.000Z' });
  });

  it('accepts valid department and status and ignores invalid ones', () => {
    expect(parseLogFilter({ department: 'fbs', status: 'done' }, NOW)).toMatchObject({ department: 'fbs', status: 'done' });
    const f = parseLogFilter({ department: 'kitchen', status: 'lost' }, NOW);
    expect(f.department).toBeUndefined();
    expect(f.status).toBeUndefined();
  });

  it('supports 1, 7 and 30 day windows and falls back to 7 for anything else', () => {
    expect(parseLogFilter({ days: '1' }, NOW).sinceIso).toBe('2026-11-24T03:00:00.000Z');
    expect(parseLogFilter({ days: '30' }, NOW).sinceIso).toBe('2026-10-26T03:00:00.000Z');
    expect(parseLogFilter({ days: '9999' }, NOW).sinceIso).toBe('2026-11-18T03:00:00.000Z');
    expect(parseLogFilter({ days: 'abc' }, NOW).sinceIso).toBe('2026-11-18T03:00:00.000Z');
  });

  it('takes the first value when a parameter is repeated', () => {
    expect(parseLogFilter({ department: ['fbs', 'housekeeping'] }, NOW).department).toBe('fbs');
  });
});
