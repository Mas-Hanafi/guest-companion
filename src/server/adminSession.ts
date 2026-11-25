import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ADMIN_COOKIE_NAME, isAdminAuthed } from '../lib/admin';
import { DEMO_COOKIE_SECRET } from './demo';

/** Rahasia cookie: dari env, atau konstanta demo hanya bila DEMO_MODE=1 (ditolak di produksi Vercel). */
export function getCookieSecret(): string {
  if (process.env.DEMO_MODE === '1' && process.env.VERCEL_ENV !== 'production') return DEMO_COOKIE_SECRET;
  return process.env.COOKIE_SECRET ?? '';
}

/** Dipanggil di awal setiap halaman admin: pertahanan kedua setelah proxy.ts. */
export async function requireAdmin(): Promise<void> {
  await connection(); // sesi dan waktu hanya ada saat permintaan nyata, bukan saat prarender
  const value = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!isAdminAuthed(value, getCookieSecret())) redirect('/admin/login');
}
