# Guest Companion — Design

Tanggal: 2026-11-25 · Status: menunggu persetujuan · Repo: `guest-companion` (terpisah dari `resort-ops-automation`, saling menaut di README)

## Tujuan dan alasan
Portofolio open source (pemilik: vibe coder dengan latar operasional resort). Masalah nyata: permintaan tamu (kebersihan, handuk, extra bed, room service) dikabarkan ke housekeeping dan FBS lewat grup WhatsApp, sering telat, dan tidak ada catatan. Guest Companion memberi setiap permintaan **jejak** (masuk, diterima oleh siapa, selesai kapan) dan **tekanan waktu** (pengingat bila belum diterima). Form QR untuk tamu hanyalah pintu masuk; nilai utamanya ada di alur staf.

## Goals
- Tamu memindai QR kamar, membuka halaman web di HP tanpa login/instal, memilih permintaan, dan melihat statusnya.
- Permintaan muncul sebagai satu pesan di grup Telegram departemen yang tepat dengan tombol **[Terima]** lalu **[Selesai]**. Siapa menekan dan jam berapa tercatat otomatis.
- Bila 10 menit belum diterima, bot mengingatkan sekali di grup yang sama.
- Halaman log manajer (hanya baca, dilindungi password): daftar permintaan, waktu respons, yang telat.
- Endpoint statistik kemarin yang dapat dipanggil Laporan Harian (`resort-ops-automation`), plus perubahan kecil di repo itu untuk menampilkannya.
- Satu skenario demo end-to-end yang bisa dijalankan orang lain dengan akun gratis sendiri.

## Non-goals (v1)
Menu room service dengan harga dan pembayaran; panduan properti (sarapan, Wi-Fi, peta); banyak properti; akun staf individual; bahasa selain Indonesia dan Inggris; mode offline/service worker; notifikasi push ke tamu.

## Anti-goals (dianggap gagal walau jalan)
- Staf harus melakukan langkah di luar tombol Terima/Selesai.
- Data kamar, tamu, atau token sungguhan masuk ke repo publik.
- Siapa pun yang tahu URL bisa mengubah status permintaan atau membanjiri grup staf.
- Kunci `service_role` Supabase atau token bot terbaca dari browser.

## Constraints
- Repo publik, MIT, properti fiktif "Villa Senja" (24 kamar, data seed).
- Gratis: Vercel Hobby + Supabase Free + Telegram Bot API.
- Bahasa pesan staf: Indonesia. Halaman tamu: Indonesia (default) dengan tombol EN.
- Secret hanya lewat environment (Vercel env, Supabase Vault); tidak pernah di kode atau chat.
- Pemilik membuat sendiri: proyek Supabase, proyek Vercel, bot + dua grup Telegram, dan mengisi secret.

## Approaches
| | Susunan | Catatan |
|---|---|---|
| **A (dipilih)** | Next.js di Vercel + Supabase (Postgres, `pg_cron`, `pg_net`) | Satu kode untuk halaman tamu, log, dan webhook. Pengingat memakai `pg_cron` → `pg_net` memanggil rute Next.js tiap menit |
| B | Supabase saja (Edge Functions + halaman statis) | Lebih sedikit bagian, tetapi logika tersebar di SQL dan Deno, sulit dibaca |
| C | Server Node + SQLite di VPS | Kode paling sederhana, tapi butuh server menyala terus, tidak gratis |

Hasil pengecekan dokumen resmi (25 Nov 2026): cron Vercel di paket Hobby terlalu jarang untuk pengingat 10 menit (cron baru dibatasi minimal tiap 15 menit), jadi penjadwal pengingat dipindah ke `pg_cron` Supabase (presisi 1 menit; `pg_net` hanya POST JSON, batas 200 request/detik). Proyek Supabase Free dijeda otomatis bila aktivitas database rendah selama 7 hari; belum terbukti apakah job `pg_cron` dihitung sebagai aktivitas, jadi demo publik bisa "tidur" dan perlu dibangunkan dari dashboard. Dicatat di README.

## Keputusan (calls saya, bisa diubah)
- **Stack:** Next.js (App Router) + TypeScript, Tailwind, `@supabase/supabase-js` hanya di server (rute API), `qrcode` untuk membuat QR, Vitest untuk tes logika murni.
- **Tanpa Supabase Realtime untuk tamu:** halaman tamu polling status tiap 5 detik lewat rute API. RLS aktif di semua tabel tanpa kebijakan untuk anon, sehingga browser tidak pernah menyentuh database langsung.
- **Pemetaan:** bersihkan kamar, ganti linen, handuk tambahan (jumlah 1–5), extra bed → Housekeeping. Room service (teks bebas, wajib diisi) → FBS.
- **Tamu tanpa login:** kamar diidentifikasi oleh `qr_token` acak (≥ 22 karakter URL-safe) di URL `/r/<token>`. Token yang tidak dikenal → halaman "QR tidak valid", tanpa membocorkan apakah kamar ada.
- **Batas laju:** per kamar + jenis permintaan, tidak boleh ada permintaan baru bila yang sebelumnya masih `sent`/`accepted`; maksimal 10 permintaan per kamar per jam. Pelanggaran → pesan ramah ke tamu, tidak masuk grup.
- **Webhook Telegram:** rute `/api/telegram/webhook` memeriksa header `X-Telegram-Bot-Api-Secret-Token` dan hanya menerima callback dari dua chat grup yang terdaftar. Transisi status memakai `UPDATE ... WHERE status = <sebelumnya>` supaya aman dari tekan ganda dan idempoten.
- **Identitas staf:** nama depan akun Telegram yang menekan tombol (tanpa akun terpisah).
- **Pengingat:** satu kali per permintaan (`reminded_at`), dikirim sebagai balasan ke pesan asli. Ambang 10 menit disimpan sebagai konstanta mudah diubah.
- **Admin:** `/admin` dilindungi `ADMIN_PASSWORD` dengan cookie bertanda tangan (HMAC), tanpa pustaka auth. Halaman `/admin/qr` mencetak semua QR kamar.
- **Statistik untuk #3:** `GET /api/stats/yesterday` dengan `Authorization: Bearer <STATS_TOKEN>`, mengembalikan jumlah permintaan kemarin per departemen dan rata-rata menit sampai diterima/selesai.

## Model data (ringkas)
`rooms(id, number unique, qr_token unique, created_at)` · `requests(id, room_id, type, department, quantity?, note?, status[sent|accepted|done|failed], created_at, accepted_at?, accepted_by?, done_at?, done_by?, reminded_at?, tg_chat_id, tg_message_id)`. Zona waktu dihitung WIB untuk "kemarin".

## Alur utama
1. Tamu buka `/r/<token>` → pilih permintaan → `POST /api/requests`.
2. Server memvalidasi, menerapkan batas laju, menyimpan baris `sent`, mengirim pesan + tombol ke grup departemen, menyimpan `tg_message_id`, dan mengembalikan `id` permintaan.
3. Staf menekan [Terima] → webhook → `accepted`, pesan diedit ("✅ Diterima: Sari · 14:34", tombol [Selesai]).
4. Staf menekan [Selesai] → `done`, pesan diedit menjadi ringkasan akhir tanpa tombol.
5. `pg_cron` tiap menit → `POST /api/cron/reminders` (secret dari Vault) → kirim pengingat untuk permintaan `sent` > 10 menit dan `reminded_at` kosong.
6. Halaman tamu polling `GET /api/requests/<id>` dan menampilkan "Terkirim → Diterima → Selesai".

## Keamanan
Secret: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (hanya server), `ADMIN_PASSWORD`, `COOKIE_SECRET`, `CRON_SECRET`, `STATS_TOKEN`. `.env.example` hanya berisi nama. Semua input dari tamu divalidasi di server (jenis, jumlah 1–5, panjang catatan ≤ 200, karakter Telegram di-escape). Rute cron dan statistik menolak tanpa secret dengan perbandingan waktu-konstan.

## Pengujian
Vitest untuk logika murni: batas laju, mesin status (urutan sah, idempoten), format pesan Telegram (termasuk escape), validasi input, penandatanganan cookie admin, perhitungan "kemarin" WIB dan rata-rata respons. Rute API diuji dengan Telegram dan Supabase palsu. Satu skrip `scripts/demo` untuk uji manual end-to-end. CI GitHub menjalankan tipe + tes.

## Keputusan tambahan (hasil builder check; semuanya call saya)
- **Siapa boleh menekan tombol:** setiap anggota dua grup terdaftar dipercaya. Grup harus khusus staf; README memberi peringatan ini. Tanpa tabel staf atau allowlist ID di v1.
- **Demo vs CI:** `scripts/demo` adalah uji asap dengan akun Telegram dan Supabase sungguhan milik pemilik/forker. CI tidak memakai secret; rute API diuji dengan Telegram dan Supabase palsu.
- **URL untuk `pg_cron`:** migrasi membaca URL aplikasi dari satu baris pengaturan (`app_url`) dan `CRON_SECRET` dari Vault. README memberi langkah pasca-deploy untuk mengisinya. Hanya URL produksi yang dipanggil (bukan preview, yang diproteksi Vercel).
- **Batas laju:** permintaan `done` atau `failed` langsung membebaskan slot jenis itu untuk kamar yang sama. Percobaan yang ditolak tidak dihitung ke batas 10 per jam.
- **Gagal kirim ke Telegram:** baris disimpan lalu ditandai `failed`; tamu melihat "Gagal terkirim, coba lagi atau hubungi resepsionis". Pengingat dan statistik mengabaikan `failed`.
- **Statistik "kemarin":** dihitung di aplikasi berdasarkan `created_at` dalam WIB. Bentuk respons: `{ date, total, byDepartment: { housekeeping|fbs: { total, accepted, done, failed, avgAcceptMin, avgDoneMin, lateCount } } }`. Rata-rata hanya dari permintaan yang sudah mencapai status itu.
- **Definisi "telat":** belum diterima dalam 10 menit sejak dibuat (termasuk yang masih `sent` setelah 10 menit). Keterlambatan penyelesaian tidak dilacak di v1.
- **Status di halaman tamu:** id permintaan disimpan di `localStorage` perangkat tamu. Tidak ada endpoint "daftar permintaan per kamar", jadi pemindai QR lain tidak bisa melihat catatan tamu sebelumnya. Memindai ulang di perangkat lain menampilkan menu baru.
- **Log admin:** default 7 hari terakhir, urut terbaru, filter departemen dan status, menampilkan catatan tamu (admin sudah berpassword).
- **Perubahan di `resort-ops-automation`:** tugas terpisah di akhir, setelah Guest Companion v1 berjalan. Bentuknya: pengambilan statistik opsional lewat `STATS_URL` + `STATS_TOKEN` dan satu baris tambahan di pesan laporan; bila tidak diisi, laporan seperti sekarang.

## Diserahkan ke builder
Struktur folder, desain visual halaman (mobile-first, bersih, mengikuti panduan desain), migrasi SQL (termasuk RLS dan job `pg_cron`), skrip seed 24 kamar, teks UI Indonesia/Inggris, dan README (cara setup bot, dua grup, Supabase, Vercel, `setWebhook`).
