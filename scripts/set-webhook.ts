// Mendaftarkan webhook Telegram ke aplikasi yang sudah di-deploy.
// Jalankan: npm run set-webhook   (butuh TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, APP_BASE_URL di .env.local)
import { buildSetWebhookBody } from '../src/lib/webhook';

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error('Isi TELEGRAM_BOT_TOKEN di .env.local dulu.');
  process.exit(1);
}

let body;
try {
  body = buildSetWebhookBody(process.env.APP_BASE_URL ?? '', process.env.TELEGRAM_WEBHOOK_SECRET ?? '');
} catch (err) {
  console.error(err instanceof Error ? err.message : 'Konfigurasi webhook tidak valid.');
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const json = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
// Token tidak pernah dicetak; hanya hasil dan deskripsi dari Telegram.
if (res.ok && json.ok) {
  console.log(`Webhook terdaftar: ${body.url}`);
} else {
  console.error(`Gagal mendaftarkan webhook (HTTP ${res.status}): ${(json.description ?? 'tanpa keterangan').replaceAll(token, '***')}`);
  process.exit(1);
}
