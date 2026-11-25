# Guest Companion

Tamu resort memindai QR di kamar, memilih layanan (bersihkan kamar, ganti linen, handuk, extra bed, room service), dan melihat statusnya berubah langsung. Staf menerima permintaan di grup Telegram dengan tombol **Terima** dan **Selesai**, dan bot mengingatkan bila 10 menit belum diterima. Setiap permintaan punya jejak: masuk jam berapa, diterima siapa, selesai kapan.

*English: guests scan a QR code in their room, send a service request, and watch its status live. Staff accept and complete requests with buttons in per-department Telegram groups, with a reminder after 10 minutes and a manager log. Next.js 16 + Supabase + Telegram; runs on free tiers. The property ("Villa Senja") and all data are fictional.*

<p>
  <img src="docs/images/guest-request-list.jpg" alt="Daftar layanan di HP, tema kaca senja" width="260">
  <img src="docs/images/guest-status-tracker.jpg" alt="Pelacak status: Terkirim, Diterima, Selesai" width="260">
</p>

![Log admin: daftar permintaan, filter, dan penanda telat](docs/images/admin-log.jpg)

## Masalah yang diselesaikan

Di banyak resort, permintaan tamu sampai ke housekeeping dan FBS lewat grup WhatsApp: sering telat, dan tidak ada catatan. Guest Companion memberi tiap permintaan satu pesan di grup yang tepat, tombol yang mencatat siapa dan kapan, pengingat otomatis, dan log untuk manajer. Staf tidak perlu melakukan apa pun di luar menekan tombol.

## Cara kerja

```
Tamu scan QR → /r/<token> → pilih layanan → POST /api/requests
                                               │ simpan di Supabase, kirim ke grup Telegram
Staf tekan [Terima] / [Selesai] → webhook Telegram → status berubah, pesan diedit
Tamu: halaman memeriksa status tiap 5 detik
pg_cron (tiap menit) → /api/cron/reminders → pengingat sekali bila 10 menit belum diterima
Manajer: /admin (log, filter, cetak QR) · /api/stats/yesterday (untuk laporan harian)
```

Stack: Next.js 16 (App Router), TypeScript, Tailwind v4, Supabase (Postgres, `pg_cron`, `pg_net`), Telegram Bot API, Vitest.

## Coba tanpa akun apa pun (mode demo)

Data di memori, Telegram dicatat di konsol. Tidak butuh Supabase, Telegram, atau Vercel.

```bash
npm install
echo DEMO_MODE=1 > .env.development.local
npm run dev -- -p 3300
```

- Tamu: <http://localhost:3300/r/demo-room-101-aaaaaaaa> (juga `-102-` dan `-103-`)
- Admin: <http://localhost:3300/admin>, password `demo-admin`
- Mode demo ditolak otomatis bila `VERCEL_ENV=production`. Data hilang setiap server dimulai ulang.
- Tombol Terima/Selesai ada di Telegram, jadi di mode demo gunakan webhook buatan untuk mensimulasikannya (lihat `test/handlers.test.ts` untuk bentuk payload).

## Setup lengkap

1. **Supabase.** Buat proyek gratis. Di SQL Editor jalankan `supabase/migrations/0001_init.sql`, lalu `0002_reminder_cron.sql`. Salin URL proyek dan kunci `service_role` (hanya untuk server, jangan pernah ke browser).
2. **Telegram.** Buat bot lewat [@BotFather](https://t.me/BotFather). Buat dua grup khusus staf (Housekeeping, FBS), tambahkan bot ke keduanya, kirim satu pesan di tiap grup, lalu ambil ID grup (angka negatif) dari `getUpdates`. Jangan membagikan token atau URL `getUpdates` ke siapa pun.
3. **Rahasia acak.** Buat nilai untuk `TELEGRAM_WEBHOOK_SECRET`, `COOKIE_SECRET`, `CRON_SECRET`, `STATS_TOKEN`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```
4. **Vercel.** Impor repo ini, isi semua variabel di tabel di bawah, deploy. Isi `APP_BASE_URL` dengan alamat publik hasil deploy, lalu deploy ulang.
5. **Lokal untuk skrip.** Salin `.env.example` menjadi `.env.local` dan isi nilainya, lalu:
   ```bash
   npm run seed          # membuat 24 kamar demo (hanya bila tabel kosong)
   npm run set-webhook   # mendaftarkan webhook Telegram ke APP_BASE_URL
   ```
6. **Pengingat.** Di SQL Editor Supabase (sekali saja):
   ```sql
   insert into public.app_settings (key, value) values ('app_url', 'https://alamat-anda.vercel.app')
     on conflict (key) do update set value = excluded.value;
   select vault.create_secret('<nilai CRON_SECRET yang sama dengan di Vercel>', 'cron_secret');
   ```
7. **Cetak QR.** Masuk ke `/admin`, buka **Cetak QR**, cetak, tempel satu di tiap kamar.
8. **Uji asap.** `npm run demo -- https://alamat-anda.vercel.app <token-kamar>`, lalu tekan tombol di grup Telegram dan lihat status berubah.

### Variabel lingkungan

| Variabel | Fungsi |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token bot dari BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Diperiksa pada setiap panggilan webhook (huruf, angka, `_`, `-`) |
| `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS` | ID dua grup staf; callback dari chat lain diabaikan |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database; kunci hanya dipakai di server |
| `APP_BASE_URL` | Alamat publik aplikasi (QR, webhook) |
| `ADMIN_PASSWORD`, `COOKIE_SECRET` | Login admin dan tanda tangan cookie sesi |
| `CRON_SECRET` | Bearer untuk `/api/cron/reminders`; sama dengan secret di Vault |
| `STATS_TOKEN` | Bearer untuk `/api/stats/yesterday` |

## Keamanan

- RLS aktif di semua tabel tanpa kebijakan apa pun: browser tidak pernah menyentuh database. Semua akses lewat server dengan `service_role`.
- Token QR acak 192 bit; token tidak dikenal menampilkan halaman generik yang sama untuk semua kegagalan.
- Satu permintaan terbuka per kamar dan jenis (dijaga indeks unik di database), maksimal 10 permintaan per kamar per jam.
- Permintaan yang dibiarkan terbuka lebih dari 6 jam ditutup otomatis (status "Ditutup otomatis") supaya tidak mengunci kamar selamanya.
- Webhook memeriksa header rahasia Telegram dan hanya menerima callback dari dua grup terdaftar. Transisi status atomik: dua staf yang menekan bersamaan, hanya satu yang menang.
- Pesan Telegram di-escape (HTML); catatan tamu tidak bisa menyisipkan markup. Pesan error tidak pernah memuat token.
- Admin: cookie `HttpOnly`, `SameSite=Strict`, kedaluwarsa 12 jam, pemeriksaan Origin, dan jeda 500 ms pada login gagal. `/admin` dijaga dua lapis (`proxy.ts` dan pemeriksaan di setiap halaman).
- Grup staf harus **khusus staf**: siapa pun di grup dipercaya untuk menekan tombol.

## Batas yang perlu diketahui

- Proyek Supabase gratis dijeda otomatis setelah sekitar 7 hari sepi; demo publik bisa "tidur" dan perlu dibangunkan dari dashboard.
- Cron gratis Vercel terlalu jarang untuk pengingat 10 menit, jadi penjadwalnya `pg_cron` di Supabase.
- Jeda login gagal hanya memperlambat tebakan password; untuk pemakaian sungguhan pakai password panjang.
- Belum ada: menu room service dengan harga dan pembayaran, panduan properti, akun staf individual, banyak properti.

## Pengembangan

```bash
npm test            # Vitest: logika, layanan, rute, admin, i18n
npm run typecheck
npm run build
```

Logika murni (validasi, batas laju, mesin status, statistik) ada di `src/lib`; layanan dan rute di `src/server` memakai antarmuka `Repo` dan `TelegramApi` sehingga bisa diuji tanpa jaringan. Rencana dan keputusan desain ada di `docs/superpowers/`; sistem desain visual di [`DESIGN.md`](DESIGN.md).

## Terkait

[`resort-ops-automation`](https://github.com/Mas-Hanafi/resort-ops-automation): laporan harian otomatis ke Telegram. Endpoint `/api/stats/yesterday` di sini dirancang untuk dibaca laporan itu.

## Lisensi

MIT. Lihat [LICENSE](LICENSE).
