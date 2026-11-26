# Guest Companion: Design

Date: 2026-11-25 · Status: awaiting approval · Repo: `guest-companion` (separate from `resort-ops-automation`; the READMEs link to each other)

## Purpose and reasons
Open source portfolio (owner: a vibe coder with a background in resort operations). The real problem: guest requests (cleaning, towels, extra bed, room service) are passed to housekeeping and F&B through WhatsApp groups, often late, and nothing is recorded. Guest Companion gives every request a **trail** (received, accepted by whom, finished when) and **time pressure** (a reminder when nobody has accepted it). The guest QR form is only the way in; the main value is in the staff workflow.

## Goals
- A guest scans the room QR code, opens a web page on their phone with no login or install, picks a request, and sees its status.
- The request appears as one message in the right department's Telegram group with an **[Accept]** button, then **[Done]**. Who pressed and when is recorded automatically.
- If nobody accepts within 10 minutes, the bot sends one reminder in the same group.
- A manager log page (read only, password protected): the list of requests, response times, and late ones.
- A "yesterday's stats" endpoint the Daily Report (`resort-ops-automation`) can call, plus a small change in that repo to show it.
- One end-to-end demo scenario that others can run with their own free accounts.

## Non-goals (v1)
A room service menu with prices and payment; a property guide (breakfast, Wi-Fi, map); multiple properties; individual staff accounts; languages other than Indonesian and English; offline mode or a service worker; push notifications to guests.

## Anti-goals (count as failure even if it works)
- Staff have to do anything beyond pressing Accept/Done.
- Real room, guest, or token data ends up in the public repo.
- Anyone who knows a URL can change a request's status or flood the staff groups.
- The Supabase `service_role` key or the bot token can be read from the browser.

## Constraints
- Public repo, MIT, fictional property "Villa Senja" (24 rooms, seed data).
- Free: Vercel Hobby + Supabase Free + Telegram Bot API.
- Staff message language: Indonesian. Guest page: Indonesian (default) with an EN button.
- Secrets only through the environment (Vercel env, Supabase Vault); never in code or chat.
- The owner creates these themselves: the Supabase project, the Vercel project, the bot and two Telegram groups, and fills in the secrets.

## Approaches
| | Setup | Notes |
|---|---|---|
| **A (chosen)** | Next.js on Vercel + Supabase (Postgres, `pg_cron`, `pg_net`) | One codebase for the guest page, the log, and the webhook. Reminders use `pg_cron` → `pg_net` calling a Next.js route every minute |
| B | Supabase only (Edge Functions + static pages) | Fewer parts, but logic is spread across SQL and Deno and is hard to read |
| C | Node server + SQLite on a VPS | Simplest code, but needs an always-on server, not free |

Checked against the official docs (25 Nov 2026): Vercel cron on the Hobby plan runs too rarely for a 10-minute reminder (new cron jobs are limited to at most every 15 minutes), so the reminder scheduler moved to Supabase `pg_cron` (1-minute precision; `pg_net` only does JSON POST, limited to 200 requests per second). A Supabase Free project pauses automatically when database activity stays low for 7 days; it is not confirmed whether `pg_cron` jobs count as activity, so a public demo can "go to sleep" and need to be woken from the dashboard. Noted in the README.

## Decisions (my calls, open to change)
- **Stack:** Next.js (App Router) + TypeScript, Tailwind, `@supabase/supabase-js` only on the server (API routes), `qrcode` to generate QR codes, Vitest for pure-logic tests.
- **No Supabase Realtime for guests:** the guest page polls the status every 5 seconds through an API route. RLS is on for every table with no policies for anon, so the browser never touches the database directly.
- **Mapping:** clean the room, change linen, extra towels (quantity 1–5), extra bed → Housekeeping. Room service (free text, required) → F&B.
- **Guests without login:** the room is identified by a random `qr_token` (≥ 22 URL-safe characters) in the URL `/r/<token>`. An unknown token → an "invalid QR" page that does not reveal whether the room exists.
- **Rate limit:** per room + request type, no new request while the previous one is still `sent`/`accepted`; at most 10 requests per room per hour. A violation → a friendly message to the guest, nothing sent to the group.
- **Telegram webhook:** the `/api/telegram/webhook` route checks the `X-Telegram-Bot-Api-Secret-Token` header and only accepts callbacks from the two registered group chats. Status transitions use `UPDATE ... WHERE status = <previous>` so they are safe against double presses and idempotent.
- **Staff identity:** the first name of the Telegram account that pressed the button (no separate accounts).
- **Reminder:** once per request (`reminded_at`), sent as a reply to the original message. The 10-minute threshold is a constant that is easy to change.
- **Admin:** `/admin` is protected by `ADMIN_PASSWORD` with a signed (HMAC) cookie, no auth library. The `/admin/qr` page prints every room QR code.
- **Stats for #3:** `GET /api/stats/yesterday` with `Authorization: Bearer <STATS_TOKEN>`, returning yesterday's request count per department and the average minutes to accepted/done.

## Data model (short)
`rooms(id, number unique, qr_token unique, created_at)` · `requests(id, room_id, type, department, quantity?, note?, status[sent|accepted|done|failed], created_at, accepted_at?, accepted_by?, done_at?, done_by?, reminded_at?, tg_chat_id, tg_message_id)`. "Yesterday" is computed in WIB (UTC+7).

## Main flow
1. The guest opens `/r/<token>` → picks a request → `POST /api/requests`.
2. The server validates, applies the rate limit, stores a `sent` row, sends a message with buttons to the department group, stores `tg_message_id`, and returns the request `id`.
3. Staff press [Accept] → webhook → `accepted`, the message is edited ("✅ Diterima: Sari · 14:34", i.e. accepted by Sari at 14:34, with a [Done] button).
4. Staff press [Done] → `done`, the message is edited into a final summary with no buttons.
5. `pg_cron` every minute → `POST /api/cron/reminders` (secret from Vault) → sends reminders for requests that have been `sent` for more than 10 minutes with an empty `reminded_at`.
6. The guest page polls `GET /api/requests/<id>` and shows "Sent → Accepted → Done".

## Security
Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `ADMIN_PASSWORD`, `COOKIE_SECRET`, `CRON_SECRET`, `STATS_TOKEN`. `.env.example` holds only the names. All guest input is validated on the server (type, quantity 1–5, note length ≤ 200, Telegram characters escaped). The cron and stats routes reject requests without the secret, using a constant-time comparison.

## Testing
Vitest for pure logic: rate limit, the status machine (valid order, idempotent), Telegram message formatting (including escaping), input validation, admin cookie signing, the WIB "yesterday" calculation and average response times. API routes are tested with fake Telegram and Supabase. One `scripts/demo` script for an end-to-end manual test. GitHub CI runs types + tests.

## Extra decisions (from the builder check; all my calls)
- **Who may press the buttons:** every member of the two registered groups is trusted. The groups must be staff only; the README warns about this. No staff table or ID allowlist in v1.
- **Demo vs CI:** `scripts/demo` is a smoke test with the owner's or forker's real Telegram and Supabase accounts. CI uses no secrets; API routes are tested with fake Telegram and Supabase.
- **URL for `pg_cron`:** the migration reads the app URL from one settings row (`app_url`) and `CRON_SECRET` from Vault. The README gives the post-deploy steps to fill them in. Only the production URL is called (not preview deployments, which Vercel protects).
- **Rate limit:** a `done` or `failed` request immediately frees that type's slot for the same room. Rejected attempts do not count toward the 10-per-hour limit.
- **Failed send to Telegram:** the row is stored and then marked `failed`; the guest sees "Failed to send, try again or contact the front desk". Reminders and stats ignore `failed`.
- **"Yesterday" stats:** computed in the app from `created_at` in WIB. Response shape: `{ date, total, byDepartment: { housekeeping|fbs: { total, accepted, done, failed, avgAcceptMin, avgDoneMin, lateCount } } }`. Averages only include requests that reached that status.
- **Definition of "late":** not accepted within 10 minutes of creation (including requests still `sent` after 10 minutes). Late completion is not tracked in v1.
- **Status on the guest page:** the request id is stored in the guest device's `localStorage`. There is no "list requests per room" endpoint, so someone else scanning the QR code cannot see a previous guest's notes. Scanning again on another device shows a fresh menu.
- **Admin log:** defaults to the last 7 days, newest first, filters for department and status, shows guest notes (the admin is already password protected).
- **Change in `resort-ops-automation`:** a separate task at the end, after Guest Companion v1 is running. Its shape: optional stats fetching through `STATS_URL` + `STATS_TOKEN` and one extra line in the report message; when unset, the report stays as it is now.

## Left to the builder
Folder structure, the visual design of the pages (mobile first, clean, following the design guidelines), SQL migrations (including RLS and the `pg_cron` job), a seed script for 24 rooms, Indonesian/English UI text, and the README (how to set up the bot, the two groups, Supabase, Vercel, `setWebhook`).
