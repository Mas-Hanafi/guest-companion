import type { Room } from '../lib/types';
import type { Container } from './handlers';
import { InMemoryRepo } from './repo.memory';
import type { TelegramApi } from './telegram';

/** Hanya untuk mode demo lokal. Jangan dipakai di mana pun yang dapat diakses orang lain. */
export const DEMO_ADMIN_PASSWORD = 'demo-admin';
export const DEMO_COOKIE_SECRET = 'demo-cookie-secret-not-for-production';

/** Tiga kamar demo. Token sengaja mudah dibaca dan hanya berlaku di mode demo. */
export const DEMO_ROOMS: Room[] = [101, 102, 103].map((n) => ({
  id: `demo-room-${n}`,
  number: String(n),
  qrToken: `demo-room-${n}-aaaaaaaa`,
}));

/**
 * Mode demo (DEMO_MODE=1): data di memori, Telegram dicatat di konsol, tanpa akun dan tanpa secret.
 * Untuk mencoba dan menjalankan pratinjau lokal saja; jangan pernah dipakai di produksi.
 */
export function createDemoContainer(log: (line: string) => void = console.info): Container {
  let nextMessageId = 1000;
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
      repo: new InMemoryRepo(DEMO_ROOMS),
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
      adminPassword: DEMO_ADMIN_PASSWORD,
      cookieSecret: DEMO_COOKIE_SECRET,
      appBaseUrl: 'http://localhost:3300',
    },
  };
}
