import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ADMIN_COOKIE_NAME, isAdminAuthed } from '../lib/admin';
import { DEMO_COOKIE_SECRET, isDemoModeEnabled } from './demo';

/** Rahasia cookie: dari env, atau konstanta demo hanya bila mode demo aktif secara sah. */
export function getCookieSecret(): string {
  if (isDemoModeEnabled()) return process.env.COOKIE_SECRET?.trim() || DEMO_COOKIE_SECRET;
  return process.env.COOKIE_SECRET ?? '';
}

/** Dipanggil di awal setiap halaman admin: pertahanan kedua setelah proxy.ts. */
export async function requireAdmin(): Promise<void> {
  await connection(); // sesi dan waktu hanya ada saat permintaan nyata, bukan saat prarender
  const value = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!isAdminAuthed(value, getCookieSecret())) redirect('/admin/login');
}
