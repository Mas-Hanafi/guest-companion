import { createDemoContainer, isDemoModeEnabled } from './demo';
import { loadEnv } from './env';
import type { Container } from './handlers';
import { SupabaseRepo } from './repo.supabase';
import { createTelegramApi } from './telegram';

// Disimpan di globalThis agar satu instance dipakai bersama oleh halaman dan semua rute (termasuk saat dev).
const holder = globalThis as { __guestCompanionContainer?: Container };

function build(): Container {
  if (process.env.DEMO_MODE === '1') {
    if (!isDemoModeEnabled()) {
      throw new Error('DEMO_MODE tidak boleh aktif di produksi tanpa ALLOW_PUBLIC_DEMO=1.');
    }
    return createDemoContainer();
  }

  const env = loadEnv(process.env);
  return {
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
      adminPassword: env.adminPassword,
      cookieSecret: env.cookieSecret,
      appBaseUrl: env.appBaseUrl,
    },
  };
}

/** Merakit dependensi dari environment. Hanya dipanggil di server (rute API dan halaman server). */
export function getContainer(): Container {
  holder.__guestCompanionContainer ??= build();
  return holder.__guestCompanionContainer;
}
