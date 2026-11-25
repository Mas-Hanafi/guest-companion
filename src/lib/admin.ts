import type { AdminFilter } from '../server/repo';
import { safeEqual, signCookie, verifyCookie } from './auth';
import { isLate } from './stats';
import type { Department, RequestRow, Status } from './types';

export const ADMIN_COOKIE_NAME = 'gc_admin';
export const ADMIN_COOKIE_MAX_AGE_S = 12 * 60 * 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const WINDOWS_DAYS = [1, 7, 30] as const;
const DEFAULT_DAYS = 7;
const DEPARTMENTS: readonly Department[] = ['housekeeping', 'fbs'];
const STATUSES: readonly Status[] = ['sent', 'accepted', 'done', 'failed', 'expired'];

/** Cookie sesi admin bertanda tangan. Selalu menolak bila password admin yang dikonfigurasi kosong. */
export function loginResponseFor(
  password: string,
  adminPassword: string,
  cookieSecret: string,
  now: Date = new Date(),
): { ok: true; cookie: string } | { ok: false } {
  if (!adminPassword || !safeEqual(password, adminPassword)) return { ok: false };
  const expiresAt = Math.floor(now.getTime() / 1000) + ADMIN_COOKIE_MAX_AGE_S;
  return { ok: true, cookie: signCookie(`admin:${expiresAt}`, cookieSecret) };
}

export function isAdminAuthed(cookieValue: string | undefined, secret: string, now: Date = new Date()): boolean {
  if (!cookieValue || !secret) return false;
  const payload = verifyCookie(cookieValue, secret);
  const match = payload ? /^admin:(\d{1,12})$/.exec(payload) : null;
  if (!match) return false;
  return Number(match[1]) * 1000 > now.getTime();
}

export type LogItem = { row: RequestRow; waitMin: number | null; late: boolean };

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/** Baris log: menit tunggu (sampai diterima, atau sejak dibuat bila belum) dan penanda telat. */
export function summarizeForLog(rows: RequestRow[], now: Date): LogItem[] {
  return rows.map((row) => {
    let waitMin: number | null = null;
    if (row.status !== 'failed' && row.status !== 'expired') {
      const end = row.acceptedAt ? Date.parse(row.acceptedAt) : now.getTime();
      waitMin = oneDecimal((end - Date.parse(row.createdAt)) / MIN_MS);
    }
    return { row, waitMin, late: isLate(row, now) };
  });
}

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Filter log dari query string; nilai tidak dikenal diabaikan, jendela default 7 hari. */
export function parseLogFilter(params: RawParams, now: Date): AdminFilter {
  const daysRaw = Number(first(params.days));
  const days = (WINDOWS_DAYS as readonly number[]).includes(daysRaw) ? daysRaw : DEFAULT_DAYS;
  const department = first(params.department);
  const status = first(params.status);
  return {
    sinceIso: new Date(now.getTime() - days * DAY_MS).toISOString(),
    ...(DEPARTMENTS.includes(department as Department) ? { department: department as Department } : {}),
    ...(STATUSES.includes(status as Status) ? { status: status as Status } : {}),
  };
}

const PUBLIC_ADMIN_PATHS = ['/admin/login', '/api/admin/login'];

function isAdminPath(pathname: string): boolean {
  return ['/admin', '/api/admin'].some((base) => pathname === base || pathname.startsWith(`${base}/`));
}

/** Keputusan penjaga rute: halaman admin tanpa sesi diarahkan ke login; login itu sendiri selalu boleh. */
export function adminRouteAction(pathname: string, authed: boolean): 'allow' | 'login' {
  if (!isAdminPath(pathname)) return 'allow';
  if (PUBLIC_ADMIN_PATHS.includes(pathname)) return 'allow';
  return authed ? 'allow' : 'login';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** "25 Nov, 10:04" dalam WIB. */
export function formatWib(iso: string): string {
  const d = new Date(Date.parse(iso) + WIB_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}:${mm}`;
}
