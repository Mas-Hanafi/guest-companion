# Guest Companion

Resort guests scan a QR code in their room, pick a service (room cleaning, fresh linen, extra towels, extra bed, room service), and watch its status change live. Staff get each request in a Telegram group with **Accept** and **Done** buttons, and the bot sends a reminder if nobody accepts within 10 minutes. Every request leaves a trail: when it came in, who accepted it, and when it was finished.

The guest pages are in Indonesian by default, with an English toggle. The property ("Villa Senja") and all data are fictional.

<p>
  <img src="docs/images/guest-request-list.jpg" alt="Service list on a phone, dusk glass theme" width="260">
  <img src="docs/images/guest-status-tracker.jpg" alt="Status tracker: Sent, Accepted, Done" width="260">
</p>

![Admin log: request list, filters, and late markers](docs/images/admin-log.jpg)

## The problem

At many resorts, guest requests reach housekeeping and F&B through WhatsApp groups. They often arrive late, and nothing is recorded. Guest Companion gives each request one message in the right group, buttons that record who acted and when, an automatic reminder, and a log for the manager. Staff only have to press buttons.

## How it works

```
Guest scans QR → /r/<token> → picks a service → POST /api/requests
                                               │ stored in Supabase, sent to the Telegram group
Staff press [Accept] / [Done] → Telegram webhook → status changes, message is edited
Guest: the page checks the status every 5 seconds
pg_cron (every minute) → /api/cron/reminders → one reminder if not accepted within 10 minutes
Manager: /admin (log, filters, QR printing) · /api/stats/yesterday (for the daily report)
```

Stack: Next.js 16 (App Router), TypeScript, Tailwind v4, Supabase (Postgres, `pg_cron`, `pg_net`), Telegram Bot API, Vitest.

## Try it without any accounts (demo mode)

Data lives in memory and Telegram messages are printed to the console. You do not need Supabase, Telegram, or Vercel.

```bash
npm install
echo DEMO_MODE=1 > .env.development.local
npm run dev -- -p 3300
```

- Guest: <http://localhost:3300/r/demo-room-101-aaaaaaaa> (also `-102-` and `-103-`)
- Admin: <http://localhost:3300/admin>, password `demo-admin`
- Demo mode refuses to start when `VERCEL_ENV=production`. Data is lost every time the server restarts.
- The Accept and Done buttons live in Telegram, so in demo mode you simulate them with a fake webhook call (see `test/handlers.test.ts` for the payload shape).

## Full setup

1. **Supabase.** Create a free project. In the SQL Editor, run `supabase/migrations/0001_init.sql`, then `0002_reminder_cron.sql`. Copy the project URL and the `service_role` key (server only; never send it to the browser).
2. **Telegram.** Create a bot with [@BotFather](https://t.me/BotFather). Create two staff-only groups (Housekeeping and F&B), add the bot to both, send one message in each group, then read the group IDs (negative numbers) from `getUpdates`. Do not share the token or the `getUpdates` URL with anyone.
3. **Random secrets.** Generate values for `TELEGRAM_WEBHOOK_SECRET`, `COOKIE_SECRET`, `CRON_SECRET`, and `STATS_TOKEN`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```
4. **Vercel.** Import this repo, fill in every variable from the table below, and deploy. Set `APP_BASE_URL` to the public address of the deployment, then deploy again.
5. **Local scripts.** Copy `.env.example` to `.env.local`, fill in the values, then:
   ```bash
   npm run seed          # creates 24 demo rooms (only when the table is empty)
   npm run set-webhook   # registers the Telegram webhook at APP_BASE_URL
   ```
6. **Reminders.** In the Supabase SQL Editor (once):
   ```sql
   insert into public.app_settings (key, value) values ('app_url', 'https://your-app.vercel.app')
     on conflict (key) do update set value = excluded.value;
   select vault.create_secret('<the same CRON_SECRET value as in Vercel>', 'cron_secret');
   ```
7. **Print the QR codes.** Sign in at `/admin`, open **Cetak QR** (Print QR), print, and put one in each room.
8. **Smoke test.** Run `npm run demo -- https://your-app.vercel.app <room-token>`, then press the buttons in the Telegram group and watch the status change.

### Environment variables

| Variable | Purpose |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Bot token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Checked on every webhook call (letters, digits, `_`, `-`) |
| `TG_CHAT_HOUSEKEEPING`, `TG_CHAT_FBS` | IDs of the two staff groups; callbacks from any other chat are ignored |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database; the key is only used on the server |
| `APP_BASE_URL` | Public address of the app (QR codes, webhook) |
| `ADMIN_PASSWORD`, `COOKIE_SECRET` | Admin login and session cookie signing |
| `CRON_SECRET` | Bearer token for `/api/cron/reminders`; same value as the secret in Vault |
| `STATS_TOKEN` | Bearer token for `/api/stats/yesterday` |

## Security

- RLS is on for every table with no policies, so the browser never touches the database. All access goes through the server with `service_role`.
- QR tokens are 192-bit random values. An unknown token shows the same generic page for every kind of failure.
- One open request per room and type (enforced by a unique index in the database), and at most 10 requests per room per hour.
- Requests left open for more than 6 hours close automatically (status "Ditutup otomatis", closed automatically) so they cannot lock a room forever.
- The webhook checks Telegram's secret header and only accepts callbacks from the two registered groups. Status changes are atomic: when two staff members press at the same moment, only one wins.
- Telegram messages are HTML-escaped, so a guest note cannot inject markup. Error messages never include tokens.
- Admin: `HttpOnly`, `SameSite=Strict` cookie that expires after 12 hours, an Origin check, and a 500 ms delay on failed logins. `/admin` is guarded twice (`proxy.ts` and a check on every page).
- The staff groups must be **staff only**: anyone in a group is trusted to press the buttons.

## Known limits

- A free Supabase project pauses after about 7 days without activity, so a public demo can go to sleep and has to be woken from the dashboard.
- Vercel's free cron runs too rarely for a 10-minute reminder, so scheduling runs on Supabase `pg_cron`.
- The delay on failed logins only slows down password guessing; use a long password for real use.
- Not built yet: a room service menu with prices and payment, a property guide, individual staff accounts, multiple properties.

## Development

```bash
npm test            # Vitest: logic, services, routes, admin, i18n
npm run typecheck
npm run build
```

Pure logic (validation, rate limiting, the status machine, statistics) lives in `src/lib`. Services and routes in `src/server` use the `Repo` and `TelegramApi` interfaces, so they can be tested without a network. Plans and design decisions are in `docs/superpowers/`; the visual design system is in [`DESIGN.md`](DESIGN.md).

## Related

[`resort-ops-automation`](https://github.com/Mas-Hanafi/resort-ops-automation): an automated daily report sent to Telegram. The `/api/stats/yesterday` endpoint here was designed to feed that report.

## License

MIT. See [LICENSE](LICENSE).
