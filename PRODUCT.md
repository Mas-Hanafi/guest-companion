# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Tamu resort** yang sedang berada di kamar, memakai HP sendiri, setelah memindai QR yang ditempel di kamar. Tidak ada akun atau login. Pekerjaannya: meminta satu layanan (bersih-bersih, ganti linen, handuk, extra bed, room service) dengan cepat, lalu tahu apakah permintaan itu sudah ditangani. Usia dan kemahiran teknologi beragam, termasuk tamu usia lanjut. Bahasa Indonesia default, English tersedia.

**Staf Housekeeping dan FBS** (pengguna sekunder) menerima permintaan di grup Telegram dengan tombol Terima/Selesai. Tampilan staf berada di Telegram, bukan di halaman ini.

**Manajer** memakai halaman admin hanya-baca (dikerjakan di tugas terpisah).

## Product Purpose

Guest Companion memberi setiap permintaan tamu sebuah jejak: kapan masuk, siapa yang menerima, kapan selesai. Di tempat asalnya, permintaan sampai ke staf lewat grup WhatsApp, sering telat, dan tidak ada catatan. Sukses bagi tamu: kirim dalam hitungan detik, lalu melihat status berubah dari Terkirim ke Diterima ke Selesai tanpa menelepon resepsionis.

## Positioning

Bukan menu layanan kamar atau aplikasi hotel. Ini formulir permintaan yang terikat ke alur staf yang tercatat. Tamu melihat status nyata (diterima oleh staf, bukan sekadar "terkirim"), dan staf punya tenggat 10 menit sebelum bot mengingatkan.

## Operating Context

Tamu memindai QR kamar (kode unik per kamar) dan masuk ke `/r/<token>`. Permintaan diteruskan ke grup Telegram departemen yang tepat. Properti dalam proyek ini fiktif ("Villa Senja", 24 kamar) karena repo bersifat open source dan publik.

## Capabilities and Constraints

- Lima jenis permintaan: Bersihkan kamar, Ganti linen, Handuk tambahan (jumlah 1-5), Extra bed, Room service (catatan teks bebas, wajib).
- Catatan opsional maksimal 200 karakter untuk jenis selain room service.
- Status: Terkirim, Diterima, Selesai, atau Gagal terkirim. Halaman memeriksa status berkala (tiap 5 detik).
- Tidak ada menu makanan, harga, atau pembayaran di versi ini.
- Id permintaan disimpan di perangkat tamu (localStorage) agar status tetap terlihat setelah halaman dimuat ulang; tidak ada daftar permintaan per kamar.
- Satu permintaan terbuka per jenis per kamar; pembatasan laju ditangani server dan ditampilkan sebagai pesan ramah.
- Next.js 16 (App Router) dan Tailwind v4 sudah terpasang; tanpa library UI tambahan kecuali benar-benar perlu.

## Brand Commitments

Nama properti "Villa Senja" (fiktif). Belum ada logo, palet, foto, atau suara merek yang mengikat.

## Evidence on Hand

Tidak ada foto properti, testimoni, atau logo nyata. Jangan membuat testimoni, klaim, atau foto yang seolah asli.

## Product Principles

1. Satu tugas per layar: pilih, kirim, lihat status.
2. Status jujur: tampilkan hanya apa yang benar-benar terjadi di sisi staf.
3. Gagal dengan sopan: setiap kegagalan menjelaskan apa yang bisa dilakukan tamu berikutnya (coba lagi atau hubungi resepsionis).
4. Tidak ada gesekan: tanpa login, tanpa instal, tanpa tutorial.

## Accessibility & Inclusion

Target WCAG AA dengan penekanan teks besar dan mudah dibaca untuk tamu usia lanjut: kontras tinggi, target sentuh besar, status tidak bergantung pada warna saja, dan gerakan dikurangi bila pengguna meminta (`prefers-reduced-motion`). Dua bahasa (Indonesia, English) harus punya isi yang setara.
