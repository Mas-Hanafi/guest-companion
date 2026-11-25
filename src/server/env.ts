export type AppEnv = {
  telegramBotToken: string;
  telegramWebhookSecret: string;
  chatHousekeeping: string;
  chatFbs: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  appBaseUrl: string;
  adminPassword: string;
  cookieSecret: string;
  cronSecret: string;
  statsToken: string;
};

const MAP: Record<keyof AppEnv, string> = {
  telegramBotToken: 'TELEGRAM_BOT_TOKEN',
  telegramWebhookSecret: 'TELEGRAM_WEBHOOK_SECRET',
  chatHousekeeping: 'TG_CHAT_HOUSEKEEPING',
  chatFbs: 'TG_CHAT_FBS',
  supabaseUrl: 'SUPABASE_URL',
  supabaseServiceRoleKey: 'SUPABASE_SERVICE_ROLE_KEY',
  appBaseUrl: 'APP_BASE_URL',
  adminPassword: 'ADMIN_PASSWORD',
  cookieSecret: 'COOKIE_SECRET',
  cronSecret: 'CRON_SECRET',
  statsToken: 'STATS_TOKEN',
};

/** Memuat dan memeriksa env. Pesan error hanya menyebut NAMA variabel, tidak pernah nilainya. */
export function loadEnv(env: Record<string, string | undefined>): AppEnv {
  const value = (name: string) => env[name]?.trim() ?? '';
  const missing = Object.values(MAP).filter((name) => !value(name));
  if (missing.length > 0) {
    throw new Error(`Variabel lingkungan belum diisi: ${missing.join(', ')}`);
  }
  const out = {} as Record<keyof AppEnv, string>;
  for (const key of Object.keys(MAP) as (keyof AppEnv)[]) out[key] = value(MAP[key]);
  return out;
}
