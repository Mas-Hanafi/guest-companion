import { REMINDER_AFTER_MIN } from './constants';
import type { Department, RequestRow } from './types';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

export type DepartmentStats = {
  total: number;
  accepted: number;
  done: number;
  failed: number;
  avgAcceptMin: number | null;
  avgDoneMin: number | null;
  lateCount: number;
};

export type StatsResponse = {
  date: string;
  total: number;
  byDepartment: Record<Department, DepartmentStats>;
};

/** Tanggal kalender (YYYY-MM-DD) pada zona WIB (UTC+7). */
export function toWibDate(d: Date): string {
  return new Date(d.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Rentang UTC untuk satu hari WIB: [fromIso, toIso). */
export function wibDayRange(date: string): { fromIso: string; toIso: string } {
  const start = Date.parse(`${date}T00:00:00Z`) - WIB_OFFSET_MS;
  return { fromIso: new Date(start).toISOString(), toIso: new Date(start + DAY_MS).toISOString() };
}

/** Telat = belum diterima dalam 10 menit sejak dibuat. `failed` tidak pernah telat. */
export function isLate(r: RequestRow, now: Date): boolean {
  if (r.status === 'failed') return false;
  const created = Date.parse(r.createdAt);
  const limit = REMINDER_AFTER_MIN * MIN_MS;
  if (r.acceptedAt) return Date.parse(r.acceptedAt) - created > limit;
  return now.getTime() - created > limit;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(mean * 10) / 10;
}

function statsFor(rows: RequestRow[], now: Date): DepartmentStats {
  const nonFailed = rows.filter((r) => r.status !== 'failed');
  const acceptMins = nonFailed.filter((r) => r.acceptedAt).map((r) => (Date.parse(r.acceptedAt!) - Date.parse(r.createdAt)) / MIN_MS);
  const doneMins = nonFailed.filter((r) => r.doneAt).map((r) => (Date.parse(r.doneAt!) - Date.parse(r.createdAt)) / MIN_MS);
  return {
    total: rows.length,
    accepted: acceptMins.length,
    done: doneMins.length,
    failed: rows.length - nonFailed.length,
    avgAcceptMin: average(acceptMins),
    avgDoneMin: average(doneMins),
    lateCount: rows.filter((r) => isLate(r, now)).length,
  };
}

/** Statistik satu hari WIB. Baris dari hari lain diabaikan. */
export function computeStats(rows: RequestRow[], date: string, now: Date): StatsResponse {
  const inDay = rows.filter((r) => toWibDate(new Date(r.createdAt)) === date);
  return {
    date,
    total: inDay.length,
    byDepartment: {
      housekeeping: statsFor(inDay.filter((r) => r.department === 'housekeeping'), now),
      fbs: statsFor(inDay.filter((r) => r.department === 'fbs'), now),
    },
  };
}
