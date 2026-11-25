---
version: 1
slug: "src-app-r-token-page-tsx"
primary_target: "src/app/r/[token]/page.tsx"
related_targets: []
---

# Guest request page (/r/[token])

Mode: Operate. Surface: halaman tamu di HP setelah memindai QR kamar. Tugas: pilih satu layanan, kirim, lihat status. Pengguna termasuk tamu usia lanjut; Indonesia default, EN tersedia. Dua keadaan: daftar permintaan dan pelacak status. Tambahan: halaman "QR tidak valid" yang generik.

Arah visual DITETAPKAN PENGGUNA (menggantikan Tenun Senja): "buat tampilannya premium, kami bisa gunakan glass theme". Struktur, isi, dan fungsi tetap; hanya dunia visualnya yang diganti.

## Direction contract

THESIS: Kaca Senja. Setiap lapisan antarmuka adalah kaca buram di atas langit senja, dan status adalah cahaya yang naik mengisi tabung kaca. Menolak arrangement bawaan kategori (daftar kartu putih datar dengan satu tombol biru) dan menolak kaca sebagai hiasan: kaca dipakai tepat di tiga tempat (bilah atas, lembar daftar layanan, tabung pelacak).

OWN-WORLD: Langit senja di balik kaca. Latar tetap (fixed) berlapis radial: matahari emas #F0B93A di kanan atas, semburat mengkudu #B53A26 di kiri, nila #2C3C93 di dasar, di atas nila malam #0B1030. Kaca: lembar buram dengan blur 22px dan saturasi 160%, isian nila semi-pekat (alfa 0.55 untuk bilah, 0.72 untuk lembar berisi teks), garis tepi putih alfa 0.18, sorotan atas inset 1px, bayangan lembut berjarak (0 10px 30px). Mode terang: "pagi", kaca putih alfa 0.62/0.78 di atas langit fajar pucat. Teks kapas #F4F2EA (gelap) atau nila #0E1433 (terang). Emas #F0C14B untuk ikon dan tombol utama (gelap); nila untuk tombol utama (terang). Huruf: Bricolage Grotesque untuk judul dan nama layanan, Atkinson Hyperlegible Next untuk isi. Pita tenun songket tipis 8px sebagai benang emas di dasar bilah atas: satu-satunya sisa identitas lama. Fallback: tanpa dukungan backdrop-filter atau dengan prefers-reduced-transparency, kaca menjadi permukaan solid.

STORY: Tamu merasa ini properti yang dirawat: kamar besar di atas langit senja, satu lembar kaca berisi lima layanan. Percaya bahwa permintaan tercatat karena tabung status menyala berurutan dan memakai tanda tetap, bukan warna saja. Bertindak: ketuk baris, isi bila perlu, Kirim, lihat tabung terisi sampai Selesai.

FIRST VIEWPORT: 375x700. Bilah kaca melayang di atas (tinggi 64px, margin 12px): "Villa Senja" kiri, pil bahasa EN/ID 48px kanan, pita songket 8px di dasar bilah. Langsung di atas langit tanpa panel: "Kamar 101" 40px dan judul "Butuh apa?" 32px. Di bawahnya satu lembar kaca besar penuh lebar berisi lima baris layanan (minimal 84px), dipisah garis halus putih alfa 0.12: ikon 32px emas, nama 22px tebal, petunjuk 18px. Tanpa pil departemen: itu istilah staf dan tidak membantu keputusan tamu (hasil finish review). Tombol utama (Kirim) 56px penuh lebar di dalam panel form yang terbuka di dalam lembar.

FORM: Pinned oleh pengguna dengan kata-kata: "buat tampilannya premium kami bisa gunakan glass theme". seed: none (pinned)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Keputusan yang masih terbuka

- Tidak ada foto properti; langit senja digambar dengan CSS (gradien radial), tanpa raster.
- Bila kaca mengurangi keterbacaan di perangkat tertentu, kontras teks menang atas efek.
