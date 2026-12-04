import type { Room } from '../lib/types';
import type { Container } from './handlers';
import { InMemoryRepo } from './repo.memory';
import type { TelegramApi } from './telegram';

/** Kredensial demo (hanya aktif bila DEMO_MODE=1 dan tanpa SUPABASE_URL). */
export const DEMO_ADMIN_PASSWORD = 'demo-admin';
export const DEMO_COOKIE_SECRET = 'demo-cookie-secret-not-for-production';

/** Tiga kamar demo. Token sengaja mudah dibaca dan hanya berlaku di mode demo. */
export const DEMO_ROOMS: Room[] = [101, 102, 103].map((n) => ({
  id: `demo-room-${n}`,
  number: String(n),
  qrToken: `demo-room-${n}-aaaaaaaa`,
}));

/**
 * Mode demo aktif bila DEMO_MODE=1 dan SUPABASE_URL tidak diset.
 * Di Vercel production hanya diizinkan jika ALLOW_PUBLIC_DEMO=1 secara eksplisit.
 */
export function isDemoModeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.DEMO_MODE !== '1') return false;
  if (env.SUPABASE_URL?.trim()) return false;
  if (env.VERCEL_ENV === 'production' && env.ALLOW_PUBLIC_DEMO !== '1') return false;
  return true;
}

/**
 * Mode demo (DEMO_MODE=1): data di memori dengan beberapa permintaan contoh, Telegram dicatat di konsol.
 */
export function createDemoContainer(log: (line: string) => void = console.info): Container {
  let nextMessageId = 1000;
  const repo = new InMemoryRepo(DEMO_ROOMS);

  // Seed realistic initial requests on rooms 102 & 103 + completed history on 101
  // (keeps room 101 clean_room open for interactive testing & unit tests)
  const now = Date.now();
  void (async () => {
    const r1 = await repo.insertRequest(
      'demo-room-101',
      { type: 'change_linen', department: 'housekeeping', quantity: null, note: 'Mohon diganti sore hari' },
      new Date(now - 95 * 60_000).toISOString(),
    );
    await repo.transition(r1.id, 'sent', 'accepted', 'Dina (HK)', new Date(now - 92 * 60_000).toISOString());
    await repo.transition(r1.id, 'accepted', 'done', 'Dina (HK)', new Date(now - 70 * 60_000).toISOString());

    const r2 = await repo.insertRequest(
      'demo-room-103',
      { type: 'room_service', department: 'fbs', quantity: null, note: '2x Nasi Goreng Kampung & Teh Hangat' },
      new Date(now - 22 * 60_000).toISOString(),
    );
    await repo.transition(r2.id, 'sent', 'accepted', 'Raka (F&B)', new Date(now - 18 * 60_000).toISOString());

    await repo.insertRequest(
      'demo-room-102',
      { type: 'extra_towel', department: 'housekeeping', quantity: 2, note: 'Untuk area kolam pribadi' },
      new Date(now - 6 * 60_000).toISOString(),
    );
  })();

  const telegram: TelegramApi = {
    async sendMessage(chatId, text) {
      log(`[demo telegram -> ${chatId}] ${text.replace(/<[^>]+>/g, '')}`);
      return nextMessageId++;
    },
    async editMessage(chatId, _messageId, text) {
      log(`[demo telegram edit -> ${chatId}] ${text.replace(/<[^>]+>/g, '')}`);
    },
    async answerCallback() {},
  };
  return {
    deps: {
      repo,
      telegram,
      now: () => new Date(),
      config: {
        chatByDepartment: { housekeeping: '-1001', fbs: '-1002' },
        allowedChatIds: ['-1001', '-1002'],
      },
    },
    env: {
      telegramWebhookSecret: 'demo-webhook-secret',
      cronSecret: 'demo-cron-secret',
      statsToken: 'demo-stats-token',
      adminPassword: process.env.ADMIN_PASSWORD?.trim() || DEMO_ADMIN_PASSWORD,
      cookieSecret: process.env.COOKIE_SECRET?.trim() || DEMO_COOKIE_SECRET,
      appBaseUrl: (process.env.APP_BASE_URL?.trim() || 'http://localhost:3300').replace(/\/$/, ''),
    },
  };
}
