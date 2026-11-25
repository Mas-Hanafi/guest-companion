const SECRET_RE = /^[A-Za-z0-9_-]{1,256}$/;
const LOCAL_RE = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i;

/** Isi setWebhook Telegram. Telegram hanya bisa memanggil alamat https yang publik. */
export function buildSetWebhookBody(
  baseUrl: string,
  secret: string,
): { url: string; secret_token: string; allowed_updates: string[] } {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!base.startsWith('https://')) throw new Error('APP_BASE_URL harus diawali https:// agar Telegram bisa memanggilnya.');
  if (LOCAL_RE.test(base.slice('https://'.length))) {
    throw new Error('APP_BASE_URL harus alamat publik, bukan localhost.');
  }
  if (!SECRET_RE.test(secret)) {
    throw new Error('TELEGRAM_WEBHOOK_SECRET wajib diisi: 1-256 karakter huruf, angka, garis bawah, atau strip.');
  }
  return { url: `${base}/api/telegram/webhook`, secret_token: secret, allowed_updates: ['callback_query'] };
}
