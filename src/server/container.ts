import { loadEnv } from './env';
import type { Container } from './handlers';
import { SupabaseRepo } from './repo.supabase';
import { createTelegramApi } from './telegram';

let cached: Container | undefined;

/** Merakit dependensi nyata dari environment. Hanya dipanggil di server (rute API dan halaman server). */
export function getContainer(): Container {
  if (cached) return cached;
  const env = loadEnv(process.env);
  cached = {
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
  return cached;
}
