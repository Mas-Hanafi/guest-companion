import { describe, expect, it } from 'vitest';
import { computeStats, isLate, toWibDate, wibDayRange } from '../src/lib/stats';
import { makeRow } from './factories';

const T = (s: string) => new Date(s);
const at = (base: string, addMin: number) => new Date(new Date(base).getTime() + addMin * 60_000).toISOString();

describe('WIB helpers', () => {
  it('toWibDate puts 17:00Z on the next WIB day', () => {
    expect(toWibDate(T('2026-11-24T16:59:59Z'))).toBe('2026-11-24');
    expect(toWibDate(T('2026-11-24T17:00:00Z'))).toBe('2026-11-25');
  });

  it('wibDayRange covers 00:00-24:00 WIB', () => {
    expect(wibDayRange('2026-11-25')).toEqual({
      fromIso: '2026-11-24T17:00:00.000Z',
      toIso: '2026-11-25T17:00:00.000Z',
    });
  });
});

describe('isLate', () => {
  const created = '2026-11-25T03:00:00.000Z';

  it('true when still sent after 10 minutes', () => {
    expect(isLate(makeRow({ status: 'sent', createdAt: created }), T(at(created, 11)))).toBe(true);
  });

  it('false when sent for under 10 minutes or exactly 10', () => {
    expect(isLate(makeRow({ status: 'sent', createdAt: created }), T(at(created, 5)))).toBe(false);
    expect(isLate(makeRow({ status: 'sent', createdAt: created }), T(at(created, 10)))).toBe(false);
  });

  it('true when accepted after 11 minutes, false when accepted after 3', () => {
    const late = makeRow({ status: 'accepted', createdAt: created, acceptedAt: at(created, 11) });
    const ok = makeRow({ status: 'accepted', createdAt: created, acceptedAt: at(created, 3) });
    expect(isLate(late, T(at(created, 30)))).toBe(true);
    expect(isLate(ok, T(at(created, 30)))).toBe(false);
  });

  it('false for failed', () => {
    expect(isLate(makeRow({ status: 'failed', createdAt: created }), T(at(created, 60)))).toBe(false);
  });
});

describe('computeStats', () => {
  const NOW = T('2026-11-26T01:00:00.000Z');
  const day = '2026-11-25';
  const created = '2026-11-25T03:00:00.000Z'; // 10:00 WIB

  it('empty list gives zeros and null averages', () => {
    const s = computeStats([], day, NOW);
    expect(s.total).toBe(0);
    expect(s.byDepartment.housekeeping).toEqual({
      total: 0,
      accepted: 0,
      done: 0,
      failed: 0,
      avgAcceptMin: null,
      avgDoneMin: null,
      lateCount: 0,
    });
    expect(s.byDepartment.fbs.avgAcceptMin).toBeNull();
  });

  it('averages only include requests that reached the state', () => {
    const rows = [
      makeRow({ status: 'done', createdAt: created, acceptedAt: at(created, 4), doneAt: at(created, 20) }),
      makeRow({ status: 'accepted', createdAt: created, acceptedAt: at(created, 8) }),
      makeRow({ status: 'sent', createdAt: created }),
    ];
    const hk = computeStats(rows, day, NOW).byDepartment.housekeeping;
    expect(hk.total).toBe(3);
    expect(hk.accepted).toBe(2);
    expect(hk.done).toBe(1);
    expect(hk.avgAcceptMin).toBe(6);
    expect(hk.avgDoneMin).toBe(20);
  });

  it('failed is excluded from averages and counted in failed', () => {
    const rows = [makeRow({ status: 'failed', createdAt: created }), makeRow({ status: 'sent', createdAt: created })];
    const hk = computeStats(rows, day, NOW).byDepartment.housekeeping;
    expect(hk.failed).toBe(1);
    expect(hk.total).toBe(2);
    expect(hk.accepted).toBe(0);
    expect(hk.avgAcceptMin).toBeNull();
    expect(hk.lateCount).toBe(1); // yang sent sudah lama; failed tidak telat
  });

  it('splits by department and ignores rows from other WIB days', () => {
    const rows = [
      makeRow({ department: 'fbs', type: 'room_service', createdAt: created }),
      makeRow({ createdAt: '2026-11-24T16:59:00.000Z' }), // 23:59 WIB hari sebelumnya
      makeRow({ createdAt: '2026-11-25T17:00:00.000Z' }), // 00:00 WIB hari berikutnya
    ];
    const s = computeStats(rows, day, NOW);
    expect(s.total).toBe(1);
    expect(s.byDepartment.fbs.total).toBe(1);
    expect(s.byDepartment.housekeeping.total).toBe(0);
  });
});
