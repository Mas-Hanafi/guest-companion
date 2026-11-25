# Guest Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplikasi web tempat tamu resort meminta layanan lewat QR kamar, diteruskan ke grup Telegram Housekeeping/FBS dengan tombol Terima/Selesai, pengingat 10 menit, dan log manajer.

**Architecture:** Logika murni (validasi, batas laju, mesin status, statistik) dipisah dari `services.ts` yang menerima dependensi (`Repo`, `TelegramApi`, jam) sehingga semua bisa diuji tanpa jaringan. Rute API Next.js tipis, hanya memanggil service. Supabase hanya diakses dari server (service role, RLS aktif tanpa kebijakan anon). Pengingat dijadwalkan `pg_cron` → `pg_net` → rute Next.js.

**Tech Stack:** Next.js (App Router) + TypeScript strict, Tailwind, `@supabase/supabase-js` (server saja), `qrcode`, Vitest, Node >=20.

**Spec:** `docs/superpowers/specs/2026-11-25-guest-companion-design.md` (baca juga bagian "Keputusan tambahan").

## Global Constraints

- Repo publik `guest-companion`, MIT, properti fiktif "Villa Senja" (24 kamar). Tidak ada data/secret asli.
- Konstanta (satu sumber di `src/lib/constants.ts`): `REMINDER_AFTER_MIN = 10`, `MAX_PER_HOUR = 10`, `MAX_NOTE_LENGTH = 200`, `QTY_MIN = 1`, `QTY_MAX = 5`, `POLL_INTERVAL_MS = 5000`, `QR_TOKEN_MIN_LENGTH = 22`.
- Pemetaan: `clean_room`, `change_linen`, `extra_towel`, `extra_bed` → `housekeeping`; `room_service` → `fbs` (catatan wajib untuk room_service; jumlah hanya untuk `extra_towel`).
- Status: `sent | accepted | done | failed`. Transisi sah: `sent→accepted→done`; selainnya ditolak diam-diam (idempoten).
- Semua tanggal "kemarin"/"hari ini" dihitung WIB (UTC+7).
- Secret hanya dari env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `COOKIE_SECRET`, `CRON_SECRET`, `STATS_TOKEN`. `.env.example` hanya nama.
- Pesan staf Bahasa Indonesia, format HTML Telegram dengan escape; UI tamu Indonesia (default) + tombol EN.
- Tugas UI: panggil skill `impeccable:impeccable` dan `ui-ux-pro-max` sebelum membangun, mobile-first, lebar uji 375px.
- Identitas git repo ini: `Mas-Hanafi <234530487+Mas-Hanafi@users.noreply.github.com>`. Jangan pakai email lain.

## Review Focus

- Dua staf menekan [Terima] hampir bersamaan, atau satu staf menekan dua kali → hanya satu transisi berhasil; yang kedua tidak error dan tidak mengubah apa pun.
- Baris tersimpan tapi Telegram gagal → status `failed`, tamu melihat pesan gagal, dan percobaan berikutnya tidak diblokir oleh baris `failed`.
- Catatan tamu berisi `<`, `&`, `>`, atau HTML → pesan Telegram tetap terkirim, tidak rusak, tidak ada injeksi markup.
- Token QR tidak dikenal/terlalu pendek, rute cron/statistik tanpa atau dengan secret salah, callback dari chat yang tidak terdaftar → ditolak tanpa membocorkan apakah kamar/permintaan ada.
- Dua eksekusi cron bersamaan atau berulang → pengingat untuk satu permintaan terkirim tepat sekali.

---

### Task 1: Scaffold, tipe, konstanta

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `LICENSE`, `.github/workflows/test.yml`, `src/lib/types.ts`, `src/lib/constants.ts`, app Next.js minimal (`src/app/layout.tsx`, `src/app/page.tsx`)

**Interfaces:**
- Produces (`src/lib/types.ts`): `RequestType`, `Department`, `Status`, `Room = { id; number; qrToken }`, `NewRequestInput = { type: RequestType; quantity?: number; note?: string }`, `RequestRow = { id; roomId; roomNumber; type; department; quantity: number|null; note: string|null; status; createdAt; acceptedAt|null; acceptedBy|null; doneAt|null; doneBy|null; remindedAt|null; tgChatId: string|null; tgMessageId: number|null }` (semua waktu ISO string).
- Produces (`src/lib/constants.ts`): konstanta Global Constraints + `TYPE_TO_DEPARTMENT: Record<RequestType, Department>`.

- [ ] **Step 1:** `git init -b main`, set identitas lokal sesuai Global Constraints. Buat proyek Next.js (TypeScript, App Router, Tailwind, `src/`), tambah `vitest`, `qrcode`, `@supabase/supabase-js`, skrip `test` (`vitest run`), `typecheck` (`tsc --noEmit`).
- [ ] **Step 2:** Tulis `types.ts` dan `constants.ts` persis sesuai Interfaces. `.env.example` memuat semua nama secret tanpa nilai; `.gitignore` memuat `.env*` (kecuali example), `node_modules`, `.next`, `.superpowers`.
- [ ] **Step 3:** `test.yml`: pada push/PR jalankan `npm ci`, `npm run typecheck`, `npm test`.
- [ ] **Step 4:** Jalankan `npm run typecheck` dan `npm run build`. Expected: lolos.
- [ ] **Step 5: Commit** `chore: scaffold Next.js project, shared types and constants`.

### Task 2: Validasi input dan pemetaan departemen

**Files:** Create `src/lib/validation.ts`; Test `test/validation.test.ts`

**Interfaces:**
- Consumes: tipe + konstanta Task 1.
- Produces: `validateRequestInput(input: unknown): { ok: true; value: NewRequestInput } | { ok: false; error: string }` dan `departmentFor(type: RequestType): Department`.

- [ ] **Step 1: Tes gagal** — nama tes: `accepts each of the five request types`; `rejects unknown type`; `extra_towel requires quantity 1-5` (0, 6, 2.5, "3" ditolak); `quantity is ignored for non-towel types`; `room_service requires a non-empty note`; `note longer than 200 chars is rejected`; `note is trimmed`; `rejects non-object input (null, string, array)`; `departmentFor maps housekeeping types and room_service to fbs`.
- [ ] **Step 2:** `npx vitest run test/validation.test.ts`. Expected: FAIL (modul belum ada).
- [ ] **Step 3:** Implementasi tanpa library validasi; pesan error singkat Bahasa Indonesia.
- [ ] **Step 4:** Jalankan tes. Expected: PASS.
- [ ] **Step 5: Commit** `feat: validate guest request input`.

### Task 3: Batas laju

**Files:** Create `src/lib/rateLimit.ts`; Test `test/rateLimit.test.ts`

**Interfaces:**
- Consumes: `RequestRow`, `RequestType`, `MAX_PER_HOUR`.
- Produces: `checkRateLimit(history: RequestRow[], type: RequestType, now: Date): { allowed: true } | { allowed: false; reason: 'open_exists' | 'hourly_limit' }` — `history` adalah permintaan kamar itu dalam 1 jam terakhir.

- [ ] **Step 1: Tes gagal** — `allows when history is empty`; `blocks same type while one is sent or accepted (open_exists)`; `done and failed free the slot`; `a different type is allowed while another is open`; `blocks the 11th request within an hour (hourly_limit)`; `failed requests do not count toward the hourly limit`; `requests older than one hour are ignored`.
- [ ] **Step 2:** Jalankan, Expected: FAIL. **Step 3:** Implementasi. **Step 4:** Jalankan, Expected: PASS.
- [ ] **Step 5: Commit** `feat: per-room rate limiting`.

### Task 4: Mesin status

**Files:** Create `src/lib/status.ts`; Test `test/status.test.ts`

**Interfaces:** Produces `nextStatus(current: Status, action: 'accept' | 'done'): 'accepted' | 'done' | null` (null = tidak sah) dan `parseCallbackData(data: string): { action: 'accept' | 'done'; id: string } | null` (format `acc:<id>` / `done:<id>`).

- [ ] **Step 1: Tes gagal** — `sent + accept -> accepted`; `accepted + done -> done`; `sent + done is rejected`; `done and failed accept nothing`; `parseCallbackData parses acc and done`; `parseCallbackData rejects garbage, empty id, and unknown prefixes`.
- [ ] **Step 2–4:** Jalankan FAIL → implementasi → PASS.
- [ ] **Step 5: Commit** `feat: request status machine and callback parsing`.

### Task 5: Waktu WIB, statistik, definisi telat

**Files:** Create `src/lib/stats.ts`; Test `test/stats.test.ts`

**Interfaces:**
- Produces: `toWibDate(d: Date): string`, `wibDayRange(date: string): { fromIso: string; toIso: string }`, `isLate(r: RequestRow, now: Date): boolean` (belum `accepted` dan `now - createdAt > REMINDER_AFTER_MIN`, atau diterima lebih dari 10 menit setelah dibuat; `failed` tidak pernah telat), `computeStats(rows: RequestRow[], date: string, now: Date): StatsResponse` dengan `StatsResponse = { date: string; total: number; byDepartment: Record<Department, { total; accepted; done; failed; avgAcceptMin: number | null; avgDoneMin: number | null; lateCount }> }`.

- [ ] **Step 1: Tes gagal** — `toWibDate puts 17:00Z on the next WIB day`; `wibDayRange covers 00:00-24:00 WIB`; `avg minutes only from requests that reached the state`; `null averages when none reached`; `failed excluded from averages and counted in failed`; `isLate true when still sent after 10 minutes`; `isLate true when accepted after 11 minutes`; `isLate false for failed`; `empty list gives zeros and null averages`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS. **Step 5: Commit** `feat: WIB date helpers and stats`.

### Task 6: Auth utilitas (cookie admin, token, perbandingan konstan)

**Files:** Create `src/lib/auth.ts`; Test `test/auth.test.ts`

**Interfaces:** Produces `safeEqual(a: string, b: string): boolean` (waktu-konstan, aman untuk panjang berbeda), `signCookie(payload: string, secret: string): string`, `verifyCookie(value: string, secret: string): string | null`, `generateQrToken(): string` (URL-safe, panjang ≥ `QR_TOKEN_MIN_LENGTH`, dari `crypto.randomBytes`), `isPlausibleToken(t: string): boolean`.

- [ ] **Step 1: Tes gagal** — `safeEqual true for equal, false for different, false for different length`; `verifyCookie returns payload for a valid signature`; `verifyCookie rejects tampered payload, tampered signature, wrong secret, and malformed values`; `generateQrToken is URL-safe, >=22 chars, and unique across 1000 calls`; `isPlausibleToken rejects short or non-URL-safe strings`.
- [ ] **Step 2–4:** FAIL → implementasi (modul `node:crypto`) → PASS. **Step 5: Commit** `feat: auth helpers`.

### Task 7: Telegram — format pesan dan klien

**Files:** Create `src/server/telegram.ts`; Test `test/telegram.test.ts`

**Interfaces:**
- Produces: `escapeHtml(s: string): string`; `type InlineKeyboard = { text: string; callback_data: string }[][]`; `keyboardFor(r: Pick<RequestRow,'id'|'status'>): InlineKeyboard | undefined` ([Terima] saat `sent`, [Selesai] saat `accepted`, tidak ada untuk lainnya); `formatRequestMessage(r: RequestRow): string` (HTML; judul departemen + nomor kamar + jam WIB, jenis/jumlah/catatan ter-escape, baris "✅ Diterima: <nama> · HH:MM" dan "🏁 Selesai: ..." sesuai status); `formatReminder(r: RequestRow): string`; `interface TelegramApi { sendMessage(chatId: string, text: string, opts?: { keyboard?: InlineKeyboard; replyToMessageId?: number }): Promise<number>; editMessage(chatId: string, messageId: number, text: string, keyboard?: InlineKeyboard): Promise<void>; answerCallback(callbackId: string, text?: string): Promise<void> }`; `createTelegramApi(token: string, fetchImpl?: typeof fetch): TelegramApi` dengan timeout 15 detik dan pesan error yang tidak memuat token (HTTP status + deskripsi Telegram yang sudah di-scrub).

- [ ] **Step 1: Tes gagal** — `escapeHtml escapes & < > and quotes`; `formatRequestMessage escapes a hostile note and staff name`; `message shows department, room, type, quantity, and WIB time`; `keyboardFor sent has only Terima with acc:<id>`; `keyboardFor accepted has only Selesai with done:<id>`; `keyboardFor done and failed has no keyboard`; `sendMessage posts chat_id, text, parse_mode HTML, reply_markup and returns message_id`; `errors include HTTP status and description but never the token`; `network failure error never includes the token`; `passes an abort signal`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS. **Step 5: Commit** `feat: Telegram formatting and client`.

### Task 8: Repo — antarmuka, versi memori, migrasi Supabase, versi Supabase

**Files:** Create `src/server/repo.ts`, `src/server/repo.memory.ts`, `src/server/repo.supabase.ts`, `supabase/migrations/0001_init.sql`; Test `test/repo.test.ts`

**Interfaces:**
- Produces (`repo.ts`): `AdminFilter = { sinceIso: string; department?: Department; status?: Status }` dan
  `interface Repo { findRoomByToken(token: string): Promise<Room | null>; listRequestsSince(roomId: string, sinceIso: string): Promise<RequestRow[]>; insertRequest(roomId: string, input: { type: RequestType; department: Department; quantity: number | null; note: string | null }, createdAtIso: string): Promise<RequestRow>; setTelegramMessage(id: string, chatId: string, messageId: number): Promise<void>; markFailed(id: string): Promise<void>; transition(id: string, from: Status, to: 'accepted' | 'done', by: string, atIso: string): Promise<RequestRow | null>; getRequest(id: string): Promise<RequestRow | null>; listDueReminders(olderThanIso: string): Promise<RequestRow[]>; markReminded(id: string, atIso: string): Promise<boolean>; listForAdmin(f: AdminFilter): Promise<RequestRow[]>; listCreatedBetween(fromIso: string, toIso: string): Promise<RequestRow[]> }`.
- Semantik wajib: `transition` hanya berhasil bila status saat ini sama dengan `from` (mengembalikan `null` kalau tidak) dan atomik; `markReminded` mengembalikan `true` hanya untuk pemanggil pertama; `listDueReminders` hanya `sent`, `remindedAt` kosong, `createdAt <= olderThanIso`.
- Migrasi: enum `request_type`, `department`, `request_status` (termasuk `failed`); tabel `rooms(id uuid pk, number text unique, qr_token text unique, created_at)`, `requests(...)` sesuai spec, tabel `app_settings(key text pk, value text)`; indeks pada `(status, created_at)` dan `(room_id, created_at)`; `ENABLE ROW LEVEL SECURITY` pada semua tabel tanpa kebijakan apa pun. `transition` dan `markReminded` di Supabase memakai `UPDATE ... WHERE status = from` / `WHERE reminded_at IS NULL ... RETURNING`.

- [ ] **Step 1: Tes gagal** (`InMemoryRepo`, dipakai bergantian untuk semua tes service) — `insertRequest then getRequest round-trips`; `findRoomByToken returns null for unknown token`; `transition succeeds from the expected status`; `transition returns null when status differs`; `two concurrent transitions from sent: exactly one wins`; `markReminded true then false`; `listDueReminders excludes accepted, failed, already reminded, and too-new`; `listForAdmin filters by department and status and sorts newest first`; `listCreatedBetween is inclusive start, exclusive end`.
- [ ] **Step 2–4:** FAIL → implementasi `InMemoryRepo` + `repo.ts` → PASS.
- [ ] **Step 5:** Tulis migrasi dan `SupabaseRepo` (tanpa tes otomatis; diverifikasi di Task 14 lewat uji asap). Jalankan `npm run typecheck`.
- [ ] **Step 6: Commit** `feat: repo interface, in-memory repo, Supabase schema and repo`.

### Task 9: Service layer

**Files:** Create `src/server/services.ts`, `src/server/env.ts`; Test `test/services.test.ts`

**Interfaces:**
- Consumes: `Repo`, `TelegramApi`, validasi, batas laju, status, stats, formatters.
- Produces: `type Deps = { repo: Repo; telegram: TelegramApi; now: () => Date; config: { chatByDepartment: Record<Department, string>; allowedChatIds: string[] } }`;
  `createRequest(deps: Deps, token: string, input: unknown): Promise<{ ok: true; id: string; status: Status } | { ok: false; code: 'invalid_token' | 'invalid_input' | 'rate_limited' | 'telegram_failed'; message: string }>` (urutan: token → validasi → batas laju → simpan → kirim; kirim gagal → `markFailed` lalu `telegram_failed`);
  `handleCallback(deps: Deps, cb: { id: string; data: string; fromName: string; chatId: string }): Promise<void>` (abaikan chat tak terdaftar dan data tak valid; `transition` null → `answerCallback` ringan tanpa mengedit; sukses → edit pesan dengan `formatRequestMessage` + `keyboardFor`);
  `sendDueReminders(deps: Deps): Promise<number>` (hanya yang `markReminded` mengembalikan `true` yang dikirim; dikirim sebagai balasan ke pesan asli);
  `getRequestStatus(deps: Deps, id: string): Promise<{ status: Status; acceptedAt: string | null; doneAt: string | null } | null>`;
  `buildStats(deps: Deps, date: string): Promise<StatsResponse>`;
  `loadEnv(env: Record<string, string | undefined>): AppEnv` (melempar error jelas bila ada secret wajib hilang; nama variabel saja di pesan, tidak nilai).

- [ ] **Step 1: Tes gagal** (pakai `InMemoryRepo` dan `FakeTelegram` yang merekam panggilan) — `creates a request, sends to the right department chat, stores message id`; `room_service goes to fbs, others to housekeeping`; `unknown token returns invalid_token and sends nothing`; `invalid input returns invalid_input and stores nothing`; `second identical open request returns rate_limited and sends nothing`; `telegram failure marks the row failed and returns telegram_failed`; `a failed request does not block the next attempt`; `hostile note reaches Telegram escaped`; `accept by Sari edits message and records name and time`; `double accept: only the first edits, second does not throw or edit`; `done after accept finalizes and removes keyboard`; `done on a sent request is ignored`; `callback from unregistered chat is ignored`; `garbage callback data is ignored`; `reminder sent once for requests older than 10 minutes`; `second sendDueReminders call sends nothing`; `two parallel sendDueReminders send exactly one reminder`; `accepted requests get no reminder`; `getRequestStatus returns null for unknown id`; `buildStats uses WIB day boundaries`; `loadEnv names every missing variable and never prints values`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS.
- [ ] **Step 5: Commit** `feat: request, callback, reminder and stats services`.

### Task 10: Rute API

**Files:** Create `src/app/api/requests/route.ts`, `src/app/api/requests/[id]/route.ts`, `src/app/api/telegram/webhook/route.ts`, `src/app/api/cron/reminders/route.ts`, `src/app/api/stats/yesterday/route.ts`, `src/server/container.ts` (merakit `Deps` nyata dari env); Test `test/routes.test.ts`

**Interfaces:** Setiap rute mengekspor handler tipis yang memanggil service; logika otorisasi dipisah ke fungsi yang bisa dites: `authorizeBearer(header: string | null, secret: string): boolean`, `authorizeTelegramSecret(header: string | null, secret: string): boolean` (keduanya memakai `safeEqual`). Respons `POST /api/requests`: 200 `{ id, status }`, 400 `invalid_input`, 404 `invalid_token`, 429 `rate_limited`, 502 `telegram_failed` dengan `message` Indonesia. `GET /api/requests/[id]` mengembalikan status saja (tanpa catatan/nomor kamar) dan 404 generik bila tidak ada.

- [ ] **Step 1: Tes gagal** — `authorizeBearer rejects missing, malformed, and wrong secrets`; `authorizeTelegramSecret rejects missing and wrong header`; `status code mapping per error code`; `GET status response never includes note or room number`; `cron route returns 401 without secret and does not call the service`; `stats route returns 401 without STATS_TOKEN`; `webhook returns 401 without the Telegram secret header and 200 quickly for ignored updates`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS (`npm run build` juga lolos).
- [ ] **Step 5: Commit** `feat: API routes with secret checks`.

### Task 11: Halaman tamu (UI)

**Files:** Create `src/i18n/messages.ts`, `src/app/r/[token]/page.tsx`, komponen di `src/components/guest/`, `src/lib/guestStorage.ts`; Test `test/i18n.test.ts`

**Interfaces:** Produces `messages: Record<'id' | 'en', Record<MessageKey, string>>`, `getInitialLang(acceptLanguage: string | null): 'id' | 'en'`, dan `rememberRequest(id: string)` / `recentRequestIds(): string[]` (localStorage, aman bila tidak tersedia).

- [ ] **Step 1: Tes gagal** — `id and en have exactly the same keys`; `no message is empty`; `getInitialLang defaults to id and picks en only for English preference`; `guestStorage survives unavailable localStorage without throwing`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS.
- [ ] **Step 5:** Panggil `impeccable:impeccable` dan `ui-ux-pro-max`, lalu bangun `/r/[token]`: lima kartu permintaan (jumlah handuk 1–5, kolom catatan wajib untuk room service), tombol EN/ID, status "Terkirim → Diterima → Selesai" dengan polling `GET /api/requests/[id]` tiap `POLL_INTERVAL_MS`, pesan ramah untuk `rate_limited`/`telegram_failed`/QR tidak valid. Server component memeriksa token lewat `isPlausibleToken` dan `repo`; token tidak dikenal menampilkan halaman generik yang sama untuk semua kegagalan.
- [ ] **Step 6:** `npm run build`, lalu cek tampilan di 375px dengan data seed (Task 13) atau data palsu; screenshot untuk README. Expected: tampil tanpa scroll horizontal, semua target sentuh ≥ 44px.
- [ ] **Step 7: Commit** `feat: guest request page`.

### Task 12: Halaman admin (log + QR)

**Files:** Create `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/app/admin/qr/page.tsx`, `src/middleware.ts`, `src/app/api/admin/login/route.ts`; Test `test/admin.test.ts`

**Interfaces:** Produces `isAdminAuthed(cookieValue: string | undefined, secret: string): boolean` (memakai `verifyCookie`), `loginResponseFor(password: string, adminPassword: string, cookieSecret: string): { ok: true; cookie: string } | { ok: false }`, `summarizeForLog(rows: RequestRow[], now: Date): { row: RequestRow; waitMin: number | null; late: boolean }[]`.

- [ ] **Step 1: Tes gagal** — `isAdminAuthed false for missing, tampered, or expired-format cookie`; `loginResponseFor rejects wrong password without revealing which part failed`; `loginResponseFor returns a verifiable cookie`; `summarizeForLog flags late rows and computes wait minutes`; `failed rows are listed but never late`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS.
- [ ] **Step 5:** Panggil `impeccable:impeccable` untuk UI. Bangun login, log (default 7 hari, filter departemen/status, urut terbaru, tampilkan catatan, tandai telat), dan `/admin/qr` yang mencetak QR + nomor kamar semua kamar (`qrcode`, URL dasar dari env). `middleware.ts` memproteksi `/admin/*` kecuali `/admin/login`.
- [ ] **Step 6:** `npm run build`. Expected: lolos. **Step 7: Commit** `feat: admin log and printable QR codes`.

### Task 13: Seed dan skrip webhook

**Files:** Create `scripts/seed.ts`, `scripts/set-webhook.ts`; Test `test/seed.test.ts`

**Interfaces:** Produces `buildRooms(count: number, genToken?: () => string): { number: string; qr_token: string }[]` (nomor `101`..); `seed.ts` memasukkan 24 kamar "Villa Senja" lewat `SupabaseRepo`-setara (hanya bila tabel kosong); `set-webhook.ts` memanggil `setWebhook` dengan `url`, `secret_token`, dan `allowed_updates: ['callback_query']`, tidak mencetak token.

- [ ] **Step 1: Tes gagal** — `buildRooms returns 24 unique numbers and unique plausible tokens`; `buildRooms is stable in shape (number is a string)`.
- [ ] **Step 2–4:** FAIL → implementasi → PASS. **Step 5:** tulis dua skrip; `npm run typecheck`. **Step 6: Commit** `feat: seed rooms and webhook setup script`.

### Task 14: Pengingat terjadwal, README, uji asap

**Files:** Create `supabase/migrations/0002_reminder_cron.sql`, `scripts/demo.ts`, `README.md`

- [ ] **Step 1:** `0002_reminder_cron.sql`: aktifkan `pg_cron` dan `pg_net`; fungsi `public.call_reminders()` membaca `app_url` dari `app_settings` dan `cron_secret` dari Vault, lalu `net.http_post` ke `<app_url>/api/cron/reminders` dengan header `Authorization: Bearer <cron_secret>` dan timeout 5000 ms; `cron.schedule('guest-reminders', '* * * * *', 'select public.call_reminders()')`. Fungsi tidak melakukan apa pun bila `app_url` kosong.
- [ ] **Step 2:** `scripts/demo.ts`: uji asap terhadap URL yang diberikan lewat argumen: kirim permintaan ke kamar demo, cetak id, tunggu, baca status; gagal dengan pesan jelas bila env/secret tidak ada.
- [ ] **Step 3:** `README.md` (Indonesia + ringkasan Inggris): masalah yang diselesaikan, diagram alur, screenshot tamu dan pesan Telegram, setup langkah demi langkah (Supabase, Vercel, bot + dua grup khusus staf, env, migrasi, seed, `set-webhook`, isi `app_url` dan Vault `cron_secret`), catatan batas (Supabase Free dijeda setelah 7 hari sepi; cron Vercel Hobby tidak dipakai), model keamanan, tautan ke `resort-ops-automation`, lisensi MIT.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: semua lolos.
- [ ] **Step 5: Commit** `docs: reminder cron migration, demo script and README`.

### Task 15: Publikasi dan uji nyata (bersama pemilik)

- [ ] **Step 1:** Pemilik membuat: proyek Supabase, proyek Vercel, grup Housekeeping dan FBS dengan bot sebagai anggota, lalu mengisi semua env di Vercel dan Vault. Token tidak dikirim ke chat; yang boleh dibagikan hanya ID chat grup.
- [ ] **Step 2:** Saya membuat repo publik `guest-companion` dan push setelah pemilik mengonfirmasi, memakai identitas noreply.
- [ ] **Step 3:** Jalankan migrasi, seed, `set-webhook`; deploy; jalankan `scripts/demo.ts` dan satu skenario manual: scan QR → permintaan muncul di grup → Terima → Selesai → status tamu berubah; biarkan satu permintaan tanpa diterima 10 menit → pengingat muncul sekali. Expected: semua langkah sesuai.
- [ ] **Step 4:** Tambah screenshot asli ke README, commit, push.

*Di luar rencana ini:* perubahan kecil di `resort-ops-automation` (statistik opsional via `STATS_URL` + `STATS_TOKEN`) dikerjakan sebagai rencana terpisah setelah Task 15.
