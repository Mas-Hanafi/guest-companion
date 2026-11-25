import { createDemoContainer } from './demo';
import { loadEnv } from './env';
import type { Container } from './handlers';
import { SupabaseRepo } from './repo.supabase';
import { createTelegramApi } from './telegram';

// Disimpan di globalThis agar satu instance dipakai bersama oleh halaman dan semua rute (termasuk saat dev).
const holder = globalThis as { __guestCompanionContainer?: Container };

/** Merakit dependensi dari environment. Hanya dipanggil di server (rute API dan halaman server). */
export function getContainer(): Container {
  if (holder.__guestCompanionContainer) return holder.__guestCompanionContainer;

  if (process.env.DEMO_MODE === '1') {
    if (process.env.VERCEL_ENV === 'production') {
      throw new Error('DEMO_MODE tidak boleh aktif di produksi.');
    }
    holder.__guestCompanionContainer = createDemoContainer();
    return holder.__guestCompanionContainer;
  }

  const env = loadEnv(process.env);
  holder.__guestCompanionContainer = {
    deps: {
      repo: new SupabaseRepo(env.supabaseUrl, env.supabaseServiceRoleKey),
      telegram: createTelegramApi(env.telegramBotToken),
      now: () => new Date(),
      config: {
        chatByDepartment: { housekeeping: env.chatHousekeeping, fbs: env.chatFbs },
        allowedChatIds: [env.chatHousekeeping, env.chatFbs],
      },
    },
    env: {
      telegramWebhookSecret: env.telegramWebhookSecret,
      cronSecret: env.cronSecret,
      statsToken: env.statsToken,
    },
  };
  return holder.__guestCompanionContainer;
}
