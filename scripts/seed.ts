// Mengisi 24 kamar "Villa Senja" bila tabel rooms masih kosong.
// Jalankan: npm run seed   (butuh SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local)
import { createClient } from '@supabase/supabase-js';
import { buildRooms } from '../src/lib/rooms';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local dulu.');
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

const { count, error: countError } = await db.from('rooms').select('id', { count: 'exact', head: true });
if (countError) {
  console.error(`Gagal membaca tabel rooms: ${countError.message}. Sudah menjalankan migrasi?`);
  process.exit(1);
}
if ((count ?? 0) > 0) {
  console.log('Tabel rooms sudah berisi data; seed dilewati.');
  process.exit(0);
}

const rows = buildRooms(24).map((r) => ({ number: r.number, qr_token: r.qrToken }));
const { error } = await db.from('rooms').insert(rows);
if (error) {
  console.error(`Gagal mengisi kamar: ${error.message}`);
  process.exit(1);
}
// Token QR sengaja tidak dicetak ke konsol; ambil lewat halaman /admin/qr.
console.log(`${rows.length} kamar dibuat. Buka /admin/qr untuk mencetak QR.`);
