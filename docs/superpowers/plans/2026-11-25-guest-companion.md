# Guest Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web app where resort guests request services through a room QR code, forwarded to Housekeeping/F&B Telegram groups with Accept/Done buttons, a 10-minute reminder, and a manager log.

**Architecture:** Pure logic (validation, rate limiting, the status machine, statistics) is kept apart from `services.ts`, which receives its dependencies (`Repo`, `TelegramApi`, a clock), so everything can be tested without a network. Next.js API routes are thin and only call services. Supabase is only accessed from the server (service role, RLS on with no anon policies). Reminders are scheduled by `pg_cron` → `pg_net` → a Next.js route.

**Tech Stack:** Next.js (App Router) + strict TypeScript, Tailwind, `@supabase/supabase-js` (server only), `qrcode`, Vitest, Node >=20.

**Spec:** `docs/superpowers/specs/2026-11-25-guest-companion-design.md` (also read the "Extra decisions" section).

## Global Constraints

- Public repo `guest-companion`, MIT, fictional property "Villa Senja" (24 rooms). No real data or secrets.
- Constants (one source in `src/lib/constants.ts`): `REMINDER_AFTER_MIN = 10`, `MAX_PER_HOUR = 10`, `MAX_NOTE_LENGTH = 200`, `QTY_MIN = 1`, `QTY_MAX = 5`, `POLL_INTERVAL_MS = 5000`, `QR_TOKEN_MIN_LENGTH = 22`.
- Mapping: `clean_room`, `change_linen`, `extra_towel`, `extra_bed` → `housekeeping`; `room_service` → `fbs` (note required for room_service; quantity only for `extra_towel`).
- Statuses: `sent | accepted | done | failed`. Valid transitions: `sent→accepted→done`; anything else is silently rejected (idempotent).
- All "yesterday"/"today" dates are computed in WIB (UTC+7).
- Secrets only from env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `COOKIE_SECRET`, `CRON_SECRET`, `STATS_TOKEN`. `.env.example` holds names only.
- Staff messages in Indonesian, Telegram HTML format with escaping; guest UI in Indonesian (default) + an EN button.
- UI tasks: call the `impeccable:impeccable` and `ui-ux-pro-max` skills before building, mobile first, 375px test width.
- Git identity for this repo: `Mas-Hanafi <234530487+Mas-Hanafi@users.noreply.github.com>`. Do not use any other email.

## Review Focus

- Two staff members press [Accept] at almost the same moment, or one staff member presses twice → only one transition succeeds; the second does not error and changes nothing.
- The row is stored but Telegram fails → status `failed`, the guest sees a failure message, and the next attempt is not blocked by the `failed` row.
- A guest note containing `<`, `&`, `>`, or HTML → the Telegram message still sends, is not broken, and no markup is injected.
- An unknown or too-short QR token, cron/stats routes without a secret or with the wrong one, a callback from an unregistered chat → rejected without revealing whether the room or request exists.
- Two cron runs at the same time, or repeated runs → the reminder for a request is sent exactly once.

---

### Task 1: Scaffold, types, constants

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `LICENSE`, `.github/workflows/test.yml`, `src/lib/types.ts`, `src/lib/constants.ts`, a minimal Next.js app (`src/app/layout.tsx`, `src/app/page.tsx`)

**Interfaces:**
- Produces (`src/lib/types.ts`): `RequestType`, `Department`, `Status`, `Room = { id; number; qrToken }`, `NewRequestInput = { type: RequestType; quantity?: number; note?: string }`, `RequestRow = { id; roomId; roomNumber; type; department; quantity: number|null; note: string|null; status; createdAt; acceptedAt|null; acceptedBy|null; doneAt|null; doneBy|null; remindedAt|null; tgChatId: string|null; tgMessageId: number|null }` (all times as ISO strings).
- Produces (`src/lib/constants.ts`): the Global Constraints constants + `TYPE_TO_DEPARTMENT: Record<RequestType, Department>`.

- [ ] **Step 1:** `git init -b main`, set the local identity from Global Constraints. Create the Next.js project (TypeScript, App Router, Tailwind, `src/`), add `vitest`, `qrcode`, `@supabase/supabase-js`, the `test` script (`vitest run`), and `typecheck` (`tsc --noEmit`).
- [ ] **Step 2:** Write `types.ts` and `constants.ts` exactly as in Interfaces. `.env.example` lists every secret name with no values; `.gitignore` covers `.env*` (except the example), `node_modules`, `.next`, `.superpowers`.
- [ ] **Step 3:** `test.yml`: on push/PR, run `npm ci`, `npm run typecheck`, `npm test`.
- [ ] **Step 4:** Run `npm run typecheck` and `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `chore: scaffold Next.js project, shared types and constants`.

### Task 2: Input validation and department mapping

**Files:** Create `src/lib/validation.ts`; Test `test/validation.test.ts`

**Interfaces:**
- Consumes: Task 1 types + constants.
- Produces: `validateRequestInput(input: unknown): { ok: true; value: NewRequestInput } | { ok: false; error: string }` and `departmentFor(type: RequestType): Department`.

- [ ] **Step 1: Failing tests:** test names: `accepts each of the five request types`; `rejects unknown type`; `extra_towel requires quantity 1-5` (0, 6, 2.5, "3" rejected); `quantity is ignored for non-towel types`; `room_service requires a non-empty note`; `note longer than 200 chars is rejected`; `note is trimmed`; `rejects non-object input (null, string, array)`; `departmentFor maps housekeeping types and room_service to fbs`.
- [ ] **Step 2:** `npx vitest run test/validation.test.ts`. Expected: FAIL (module does not exist yet).
- [ ] **Step 3:** Implement without a validation library; short error messages in Indonesian.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: validate guest request input`.

### Task 3: Rate limit

**Files:** Create `src/lib/rateLimit.ts`; Test `test/rateLimit.test.ts`

**Interfaces:**
- Consumes: `RequestRow`, `RequestType`, `MAX_PER_HOUR`.
- Produces: `checkRateLimit(history: RequestRow[], type: RequestType, now: Date): { allowed: true } | { allowed: false; reason: 'open_exists' | 'hourly_limit' }`, where `history` is that room's requests from the last hour.

- [ ] **Step 1: Failing tests:** `allows when history is empty`; `blocks same type while one is sent or accepted (open_exists)`; `done and failed free the slot`; `a different type is allowed while another is open`; `blocks the 11th request within an hour (hourly_limit)`; `failed requests do not count toward the hourly limit`; `requests older than one hour are ignored`.
- [ ] **Step 2:** Run, Expected: FAIL. **Step 3:** Implement. **Step 4:** Run, Expected: PASS.
- [ ] **Step 5: Commit** `feat: per-room rate limiting`.

### Task 4: Status machine

**Files:** Create `src/lib/status.ts`; Test `test/status.test.ts`

**Interfaces:** Produces `nextStatus(current: Status, action: 'accept' | 'done'): 'accepted' | 'done' | null` (null = invalid) and `parseCallbackData(data: string): { action: 'accept' | 'done'; id: string } | null` (format `acc:<id>` / `done:<id>`).

- [ ] **Step 1: Failing tests:** `sent + accept -> accepted`; `accepted + done -> done`; `sent + done is rejected`; `done and failed accept nothing`; `parseCallbackData parses acc and done`; `parseCallbackData rejects garbage, empty id, and unknown prefixes`.
- [ ] **Step 2–4:** Run FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: request status machine and callback parsing`.

### Task 5: WIB time, stats, definition of late

**Files:** Create `src/lib/stats.ts`; Test `test/stats.test.ts`

**Interfaces:**
- Produces: `toWibDate(d: Date): string`, `wibDayRange(date: string): { fromIso: string; toIso: string }`, `isLate(r: RequestRow, now: Date): boolean` (not yet `accepted` and `now - createdAt > REMINDER_AFTER_MIN`, or accepted more than 10 minutes after creation; `failed` is never late), `computeStats(rows: RequestRow[], date: string, now: Date): StatsResponse` with `StatsResponse = { date: string; total: number; byDepartment: Record<Department, { total; accepted; done; failed; avgAcceptMin: number | null; avgDoneMin: number | null; lateCount }> }`.

- [ ] **Step 1: Failing tests:** `toWibDate puts 17:00Z on the next WIB day`; `wibDayRange covers 00:00-24:00 WIB`; `avg minutes only from requests that reached the state`; `null averages when none reached`; `failed excluded from averages and counted in failed`; `isLate true when still sent after 10 minutes`; `isLate true when accepted after 11 minutes`; `isLate false for failed`; `empty list gives zeros and null averages`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat: WIB date helpers and stats`.

### Task 6: Auth utilities (admin cookie, token, constant-time comparison)

**Files:** Create `src/lib/auth.ts`; Test `test/auth.test.ts`

**Interfaces:** Produces `safeEqual(a: string, b: string): boolean` (constant time, safe for different lengths), `signCookie(payload: string, secret: string): string`, `verifyCookie(value: string, secret: string): string | null`, `generateQrToken(): string` (URL-safe, length ≥ `QR_TOKEN_MIN_LENGTH`, from `crypto.randomBytes`), `isPlausibleToken(t: string): boolean`.

- [ ] **Step 1: Failing tests:** `safeEqual true for equal, false for different, false for different length`; `verifyCookie returns payload for a valid signature`; `verifyCookie rejects tampered payload, tampered signature, wrong secret, and malformed values`; `generateQrToken is URL-safe, >=22 chars, and unique across 1000 calls`; `isPlausibleToken rejects short or non-URL-safe strings`.
- [ ] **Step 2–4:** FAIL → implement (`node:crypto` module) → PASS. **Step 5: Commit** `feat: auth helpers`.

### Task 7: Telegram message formatting and client

**Files:** Create `src/server/telegram.ts`; Test `test/telegram.test.ts`

**Interfaces:**
- Produces: `escapeHtml(s: string): string`; `type InlineKeyboard = { text: string; callback_data: string }[][]`; `keyboardFor(r: Pick<RequestRow,'id'|'status'>): InlineKeyboard | undefined` ([Terima] (Accept) when `sent`, [Selesai] (Done) when `accepted`, none otherwise); `formatRequestMessage(r: RequestRow): string` (HTML; department title + room number + WIB time, escaped type/quantity/note, plus the lines "✅ Diterima: <name> · HH:MM" (accepted) and "🏁 Selesai: ..." (done) depending on status); `formatReminder(r: RequestRow): string`; `interface TelegramApi { sendMessage(chatId: string, text: string, opts?: { keyboard?: InlineKeyboard; replyToMessageId?: number }): Promise<number>; editMessage(chatId: string, messageId: number, text: string, keyboard?: InlineKeyboard): Promise<void>; answerCallback(callbackId: string, text?: string): Promise<void> }`; `createTelegramApi(token: string, fetchImpl?: typeof fetch): TelegramApi` with a 15-second timeout and error messages that never contain the token (HTTP status + scrubbed Telegram description).

- [ ] **Step 1: Failing tests:** `escapeHtml escapes & < > and quotes`; `formatRequestMessage escapes a hostile note and staff name`; `message shows department, room, type, quantity, and WIB time`; `keyboardFor sent has only Terima with acc:<id>`; `keyboardFor accepted has only Selesai with done:<id>`; `keyboardFor done and failed has no keyboard`; `sendMessage posts chat_id, text, parse_mode HTML, reply_markup and returns message_id`; `errors include HTTP status and description but never the token`; `network failure error never includes the token`; `passes an abort signal`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat: Telegram formatting and client`.

### Task 8: Repo: interface, in-memory version, Supabase migration, Supabase version

**Files:** Create `src/server/repo.ts`, `src/server/repo.memory.ts`, `src/server/repo.supabase.ts`, `supabase/migrations/0001_init.sql`; Test `test/repo.test.ts`

**Interfaces:**
- Produces (`repo.ts`): `AdminFilter = { sinceIso: string; department?: Department; status?: Status }` and
  `interface Repo { findRoomByToken(token: string): Promise<Room | null>; listRequestsSince(roomId: string, sinceIso: string): Promise<RequestRow[]>; insertRequest(roomId: string, input: { type: RequestType; department: Department; quantity: number | null; note: string | null }, createdAtIso: string): Promise<RequestRow>; setTelegramMessage(id: string, chatId: string, messageId: number): Promise<void>; markFailed(id: string): Promise<void>; transition(id: string, from: Status, to: 'accepted' | 'done', by: string, atIso: string): Promise<RequestRow | null>; getRequest(id: string): Promise<RequestRow | null>; listDueReminders(olderThanIso: string): Promise<RequestRow[]>; markReminded(id: string, atIso: string): Promise<boolean>; listForAdmin(f: AdminFilter): Promise<RequestRow[]>; listCreatedBetween(fromIso: string, toIso: string): Promise<RequestRow[]> }`.
- Required semantics: `transition` only succeeds when the current status equals `from` (returns `null` otherwise) and is atomic; `markReminded` returns `true` only for the first caller; `listDueReminders` returns only `sent` rows with an empty `remindedAt` and `createdAt <= olderThanIso`.
- Migration: enums `request_type`, `department`, `request_status` (including `failed`); tables `rooms(id uuid pk, number text unique, qr_token text unique, created_at)`, `requests(...)` as in the spec, and `app_settings(key text pk, value text)`; indexes on `(status, created_at)` and `(room_id, created_at)`; `ENABLE ROW LEVEL SECURITY` on every table with no policies at all. In Supabase, `transition` and `markReminded` use `UPDATE ... WHERE status = from` / `WHERE reminded_at IS NULL ... RETURNING`.

- [ ] **Step 1: Failing tests** (`InMemoryRepo`, also used by every service test): `insertRequest then getRequest round-trips`; `findRoomByToken returns null for unknown token`; `transition succeeds from the expected status`; `transition returns null when status differs`; `two concurrent transitions from sent: exactly one wins`; `markReminded true then false`; `listDueReminders excludes accepted, failed, already reminded, and too-new`; `listForAdmin filters by department and status and sorts newest first`; `listCreatedBetween is inclusive start, exclusive end`.
- [ ] **Step 2–4:** FAIL → implement `InMemoryRepo` + `repo.ts` → PASS.
- [ ] **Step 5:** Write the migration and `SupabaseRepo` (no automated tests; verified in Task 14 through the smoke test). Run `npm run typecheck`.
- [ ] **Step 6: Commit** `feat: repo interface, in-memory repo, Supabase schema and repo`.

### Task 9: Service layer

**Files:** Create `src/server/services.ts`, `src/server/env.ts`; Test `test/services.test.ts`

**Interfaces:**
- Consumes: `Repo`, `TelegramApi`, validation, rate limit, status, stats, formatters.
- Produces: `type Deps = { repo: Repo; telegram: TelegramApi; now: () => Date; config: { chatByDepartment: Record<Department, string>; allowedChatIds: string[] } }`;
  `createRequest(deps: Deps, token: string, input: unknown): Promise<{ ok: true; id: string; status: Status } | { ok: false; code: 'invalid_token' | 'invalid_input' | 'rate_limited' | 'telegram_failed'; message: string }>` (order: token → validation → rate limit → store → send; a failed send → `markFailed`, then `telegram_failed`);
  `handleCallback(deps: Deps, cb: { id: string; data: string; fromName: string; chatId: string }): Promise<void>` (ignores unregistered chats and invalid data; `transition` returning null → a light `answerCallback` without editing; success → edit the message with `formatRequestMessage` + `keyboardFor`);
  `sendDueReminders(deps: Deps): Promise<number>` (only rows where `markReminded` returns `true` are sent; sent as a reply to the original message);
  `getRequestStatus(deps: Deps, id: string): Promise<{ status: Status; acceptedAt: string | null; doneAt: string | null } | null>`;
  `buildStats(deps: Deps, date: string): Promise<StatsResponse>`;
  `loadEnv(env: Record<string, string | undefined>): AppEnv` (throws a clear error when a required secret is missing; only variable names in the message, never values).

- [ ] **Step 1: Failing tests** (using `InMemoryRepo` and a `FakeTelegram` that records calls): `creates a request, sends to the right department chat, stores message id`; `room_service goes to fbs, others to housekeeping`; `unknown token returns invalid_token and sends nothing`; `invalid input returns invalid_input and stores nothing`; `second identical open request returns rate_limited and sends nothing`; `telegram failure marks the row failed and returns telegram_failed`; `a failed request does not block the next attempt`; `hostile note reaches Telegram escaped`; `accept by Sari edits message and records name and time`; `double accept: only the first edits, second does not throw or edit`; `done after accept finalizes and removes keyboard`; `done on a sent request is ignored`; `callback from unregistered chat is ignored`; `garbage callback data is ignored`; `reminder sent once for requests older than 10 minutes`; `second sendDueReminders call sends nothing`; `two parallel sendDueReminders send exactly one reminder`; `accepted requests get no reminder`; `getRequestStatus returns null for unknown id`; `buildStats uses WIB day boundaries`; `loadEnv names every missing variable and never prints values`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: request, callback, reminder and stats services`.

### Task 10: API routes

**Files:** Create `src/app/api/requests/route.ts`, `src/app/api/requests/[id]/route.ts`, `src/app/api/telegram/webhook/route.ts`, `src/app/api/cron/reminders/route.ts`, `src/app/api/stats/yesterday/route.ts`, `src/server/container.ts` (builds the real `Deps` from env); Test `test/routes.test.ts`

**Interfaces:** Each route exports a thin handler that calls a service; authorization logic lives in testable functions: `authorizeBearer(header: string | null, secret: string): boolean`, `authorizeTelegramSecret(header: string | null, secret: string): boolean` (both use `safeEqual`). `POST /api/requests` responses: 200 `{ id, status }`, 400 `invalid_input`, 404 `invalid_token`, 429 `rate_limited`, 502 `telegram_failed`, with an Indonesian `message`. `GET /api/requests/[id]` returns the status only (no note or room number) and a generic 404 when it does not exist.

- [ ] **Step 1: Failing tests:** `authorizeBearer rejects missing, malformed, and wrong secrets`; `authorizeTelegramSecret rejects missing and wrong header`; `status code mapping per error code`; `GET status response never includes note or room number`; `cron route returns 401 without secret and does not call the service`; `stats route returns 401 without STATS_TOKEN`; `webhook returns 401 without the Telegram secret header and 200 quickly for ignored updates`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm run build` also passes).
- [ ] **Step 5: Commit** `feat: API routes with secret checks`.

### Task 11: Guest page (UI)

**Files:** Create `src/i18n/messages.ts`, `src/app/r/[token]/page.tsx`, components in `src/components/guest/`, `src/lib/guestStorage.ts`; Test `test/i18n.test.ts`

**Interfaces:** Produces `messages: Record<'id' | 'en', Record<MessageKey, string>>`, `getInitialLang(acceptLanguage: string | null): 'id' | 'en'`, and `rememberRequest(id: string)` / `recentRequestIds(): string[]` (localStorage, safe when unavailable).

- [ ] **Step 1: Failing tests:** `id and en have exactly the same keys`; `no message is empty`; `getInitialLang defaults to id and picks en only for English preference`; `guestStorage survives unavailable localStorage without throwing`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Call `impeccable:impeccable` and `ui-ux-pro-max`, then build `/r/[token]`: five request cards (towel quantity 1–5, a required note field for room service), an EN/ID button, a "Sent → Accepted → Done" status that polls `GET /api/requests/[id]` every `POLL_INTERVAL_MS`, and friendly messages for `rate_limited`/`telegram_failed`/invalid QR. The server component checks the token through `isPlausibleToken` and `repo`; an unknown token shows the same generic page for every failure.
- [ ] **Step 6:** `npm run build`, then check the layout at 375px with seed data (Task 13) or fake data; screenshots for the README. Expected: no horizontal scroll, every touch target ≥ 44px.
- [ ] **Step 7: Commit** `feat: guest request page`.

### Task 12: Admin pages (log + QR)

**Files:** Create `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/app/admin/qr/page.tsx`, `src/middleware.ts`, `src/app/api/admin/login/route.ts`; Test `test/admin.test.ts`

**Interfaces:** Produces `isAdminAuthed(cookieValue: string | undefined, secret: string): boolean` (uses `verifyCookie`), `loginResponseFor(password: string, adminPassword: string, cookieSecret: string): { ok: true; cookie: string } | { ok: false }`, `summarizeForLog(rows: RequestRow[], now: Date): { row: RequestRow; waitMin: number | null; late: boolean }[]`.

- [ ] **Step 1: Failing tests:** `isAdminAuthed false for missing, tampered, or expired-format cookie`; `loginResponseFor rejects wrong password without revealing which part failed`; `loginResponseFor returns a verifiable cookie`; `summarizeForLog flags late rows and computes wait minutes`; `failed rows are listed but never late`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Call `impeccable:impeccable` for the UI. Build the login, the log (default 7 days, department/status filters, newest first, shows notes, marks late rows), and `/admin/qr`, which prints the QR code + room number for every room (`qrcode`, base URL from env). `middleware.ts` protects `/admin/*` except `/admin/login`.
- [ ] **Step 6:** `npm run build`. Expected: pass. **Step 7: Commit** `feat: admin log and printable QR codes`.

### Task 13: Seed and webhook scripts

**Files:** Create `scripts/seed.ts`, `scripts/set-webhook.ts`; Test `test/seed.test.ts`

**Interfaces:** Produces `buildRooms(count: number, genToken?: () => string): { number: string; qr_token: string }[]` (numbers from `101`); `seed.ts` inserts 24 "Villa Senja" rooms through a `SupabaseRepo` equivalent (only when the table is empty); `set-webhook.ts` calls `setWebhook` with `url`, `secret_token`, and `allowed_updates: ['callback_query']`, and never prints the token.

- [ ] **Step 1: Failing tests:** `buildRooms returns 24 unique numbers and unique plausible tokens`; `buildRooms is stable in shape (number is a string)`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** write both scripts; `npm run typecheck`. **Step 6: Commit** `feat: seed rooms and webhook setup script`.

### Task 14: Scheduled reminders, README, smoke test

**Files:** Create `supabase/migrations/0002_reminder_cron.sql`, `scripts/demo.ts`, `README.md`

- [ ] **Step 1:** `0002_reminder_cron.sql`: enable `pg_cron` and `pg_net`; a `public.call_reminders()` function reads `app_url` from `app_settings` and `cron_secret` from Vault, then calls `net.http_post` on `<app_url>/api/cron/reminders` with the header `Authorization: Bearer <cron_secret>` and a 5000 ms timeout; `cron.schedule('guest-reminders', '* * * * *', 'select public.call_reminders()')`. The function does nothing when `app_url` is empty.
- [ ] **Step 2:** `scripts/demo.ts`: a smoke test against the URL passed as an argument: send a request to a demo room, print the id, wait, read the status; fail with a clear message when env or secrets are missing.
- [ ] **Step 3:** `README.md` (Indonesian + an English summary): the problem it solves, a flow diagram, screenshots of the guest page and the Telegram message, step-by-step setup (Supabase, Vercel, the bot + two staff-only groups, env, migrations, seed, `set-webhook`, filling in `app_url` and the Vault `cron_secret`), notes on limits (Supabase Free pauses after 7 quiet days; Vercel Hobby cron is not used), the security model, a link to `resort-ops-automation`, MIT license.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** `docs: reminder cron migration, demo script and README`.

### Task 15: Publishing and a real test (with the owner)

- [ ] **Step 1:** The owner creates the Supabase project, the Vercel project, and the Housekeeping and F&B groups with the bot as a member, then fills in every env value in Vercel and Vault. Tokens are never sent to the chat; only the group chat IDs may be shared.
- [ ] **Step 2:** I create the public `guest-companion` repo and push after the owner confirms, using the noreply identity.
- [ ] **Step 3:** Run the migrations, seed, `set-webhook`; deploy; run `scripts/demo.ts` and one manual scenario: scan the QR → the request appears in the group → Accept → Done → the guest status changes; leave one request unaccepted for 10 minutes → the reminder appears once. Expected: every step behaves as described.
- [ ] **Step 4:** Add real screenshots to the README, commit, push.

*Outside this plan:* the small change in `resort-ops-automation` (optional stats through `STATS_URL` + `STATS_TOKEN`) is done as a separate plan after Task 15.
