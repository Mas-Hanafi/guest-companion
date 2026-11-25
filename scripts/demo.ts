// Uji asap: kirim satu permintaan ke aplikasi yang berjalan lalu pantau statusnya.
// Jalankan: npm run demo -- <base-url> <token-qr-kamar> [jenis]
// Contoh:   npm run demo -- https://aplikasi-anda.vercel.app <token> clean_room
// Lalu tekan [Terima] dan [Selesai] di grup Telegram dan lihat status berubah di sini.

export {}; // menjadikan berkas ini modul agar top-level await sah

const [baseUrl, token, type = 'clean_room'] = process.argv.slice(2);
if (!baseUrl || !token) {
  console.error('Pemakaian: npm run demo -- <base-url> <token-qr-kamar> [jenis]');
  process.exit(1);
}

const base = baseUrl.replace(/\/+$/, '');
const input = type === 'room_service' ? { type, note: 'uji asap: teh panas 1' } : { type };

const res = await fetch(`${base}/api/requests`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ token, ...input }),
}).catch((err: unknown) => {
  console.error(`Tidak bisa menghubungi ${base}: ${err instanceof Error ? err.message : 'kesalahan jaringan'}`);
  process.exit(1);
});

const created = (await res.json().catch(() => ({}))) as { id?: string; code?: string; message?: string };
if (!res.ok || !created.id) {
  console.error(`Permintaan ditolak (HTTP ${res.status}, ${created.code ?? 'tanpa kode'}): ${created.message ?? ''}`);
  process.exit(1);
}
console.log(`Permintaan terkirim. Cek grup Telegram departemen yang sesuai dan tekan tombolnya.`);

let last = '';
const deadline = Date.now() + 5 * 60_000;
while (Date.now() < deadline) {
  const status = (await (await fetch(`${base}/api/requests/${created.id}`, { cache: 'no-store' })).json()) as { status?: string };
  if (status.status && status.status !== last) {
    last = status.status;
    console.log(`status: ${last}`);
  }
  if (last === 'done' || last === 'failed') process.exit(last === 'done' ? 0 : 1);
  await new Promise((r) => setTimeout(r, 3000));
}
console.error('Batas waktu 5 menit habis sebelum permintaan selesai.');
process.exit(1);
