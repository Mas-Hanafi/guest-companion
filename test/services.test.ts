import { beforeEach, describe, expect, it } from 'vitest';
import type { Room } from '../src/lib/types';
import { InMemoryRepo } from '../src/server/repo.memory';
import { loadEnv } from '../src/server/env';
import {
  buildStats,
  createRequest,
  getRequestStatus,
  handleCallback,
  sendDueReminders,
  type Deps,
} from '../src/server/services';
import type { InlineKeyboard, TelegramApi } from '../src/server/telegram';

const ROOM: Room = { id: 'room-1', number: '101', qrToken: 'tok-aaaaaaaaaaaaaaaaaaaaaa' };
const ROOM2: Room = { id: 'room-2', number: '102', qrToken: 'tok-bbbbbbbbbbbbbbbbbbbbbb' };
const HK = '-1001';
const FBS = '-1002';
const T0 = new Date('2026-11-25T03:00:00.000Z');

class FakeTelegram implements TelegramApi {
  sent: { chatId: string; text: string; keyboard?: InlineKeyboard; replyTo?: number; messageId: number }[] = [];
  edits: { chatId: string; messageId: number; text: string; keyboard?: InlineKeyboard }[] = [];
  answers: { id: string; text?: string }[] = [];
  failSend = false;
  private next = 100;

  async sendMessage(chatId: string, text: string, opts: { keyboard?: InlineKeyboard; replyToMessageId?: number } = {}) {
    if (this.failSend) throw new Error('Telegram API error: HTTP 403 (Forbidden)');
    const messageId = this.next++;
    this.sent.push({ chatId, text, keyboard: opts.keyboard, replyTo: opts.replyToMessageId, messageId });
    return messageId;
  }
  async editMessage(chatId: string, messageId: number, text: string, keyboard?: InlineKeyboard) {
    this.edits.push({ chatId, messageId, text, keyboard });
  }
  async answerCallback(id: string, text?: string) {
    this.answers.push({ id, text });
  }
}

let repo: InMemoryRepo;
let tg: FakeTelegram;
let clock: { t: Date };
let deps: Deps;

beforeEach(() => {
  repo = new InMemoryRepo([ROOM, ROOM2]);
  tg = new FakeTelegram();
  clock = { t: new Date(T0) };
  deps = {
    repo,
    telegram: tg,
    now: () => new Date(clock.t),
    config: { chatByDepartment: { housekeeping: HK, fbs: FBS }, allowedChatIds: [HK, FBS] },
  };
});

const advance = (min: number) => {
  clock.t = new Date(clock.t.getTime() + min * 60_000);
};

async function create(type: 'clean_room' | 'extra_bed' | 'room_service' = 'clean_room', token = ROOM.qrToken) {
  const input = type === 'room_service' ? { type, note: 'nasi goreng' } : { type };
  const res = await createRequest(deps, token, input);
  if (!res.ok) throw new Error(`create failed: ${res.code}`);
  return res.id;
}

const cb = (id: string, data: string, fromName = 'Sari', chatId = HK) => ({ id, data, fromName, chatId });

describe('createRequest', () => {
  it('creates a request, sends to the right department chat, stores message id', async () => {
    const res = await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: true, status: 'sent' });
    expect(tg.sent).toHaveLength(1);
    expect(tg.sent[0].chatId).toBe(HK);
    expect(tg.sent[0].keyboard).toBeDefined();
    const row = await repo.getRequest((res as { id: string }).id);
    expect(row?.tgMessageId).toBe(tg.sent[0].messageId);
    expect(row?.tgChatId).toBe(HK);
  });

  it('room_service goes to fbs, the others to housekeeping', async () => {
    await create('room_service');
    await create('extra_bed');
    expect(tg.sent.map((m) => m.chatId)).toEqual([FBS, HK]);
  });

  it('unknown or malformed token returns invalid_token and sends nothing', async () => {
    for (const token of ['tok-zzzzzzzzzzzzzzzzzzzzzz', 'x', '']) {
      const res = await createRequest(deps, token, { type: 'clean_room' });
      expect(res).toMatchObject({ ok: false, code: 'invalid_token' });
    }
    expect(tg.sent).toHaveLength(0);
  });

  it('invalid input returns invalid_input and stores nothing', async () => {
    const res = await createRequest(deps, ROOM.qrToken, { type: 'minibar' });
    expect(res).toMatchObject({ ok: false, code: 'invalid_input' });
    expect(await repo.listForAdmin({ sinceIso: '2000-01-01T00:00:00.000Z' })).toHaveLength(0);
    expect(tg.sent).toHaveLength(0);
  });

  it('second identical open request returns rate_limited and sends nothing', async () => {
    await create('clean_room');
    const res = await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: false, code: 'rate_limited' });
    expect(tg.sent).toHaveLength(1);
  });

  it('two simultaneous identical requests: exactly one is stored and sent', async () => {
    const results = await Promise.all([
      createRequest(deps, ROOM.qrToken, { type: 'clean_room' }),
      createRequest(deps, ROOM.qrToken, { type: 'clean_room' }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === 'rate_limited')).toHaveLength(1);
    expect(tg.sent).toHaveLength(1);
  });

  it('telegram failure marks the row failed and returns telegram_failed', async () => {
    tg.failSend = true;
    const res = await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: false, code: 'telegram_failed' });
    const rows = await repo.listForAdmin({ sinceIso: '2000-01-01T00:00:00.000Z' });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('failed');
  });

  it('a failed request does not block the next attempt', async () => {
    tg.failSend = true;
    await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    tg.failSend = false;
    const res = await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: true });
    expect(tg.sent).toHaveLength(1);
  });

  it('hostile note reaches Telegram escaped', async () => {
    await createRequest(deps, ROOM.qrToken, { type: 'room_service', note: '<b>x</b> & <a href="evil">y</a>' });
    expect(tg.sent[0].text).not.toContain('<a href');
    expect(tg.sent[0].text).toContain('&lt;a href=&quot;evil&quot;&gt;');
    expect(tg.sent[0].text).toContain('&amp;');
  });
});

describe('handleCallback', () => {
  it('accept by Sari edits the message and records name and time', async () => {
    const id = await create();
    advance(4);
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Sari'));
    const row = await repo.getRequest(id);
    expect(row).toMatchObject({ status: 'accepted', acceptedBy: 'Sari' });
    expect(tg.edits).toHaveLength(1);
    expect(tg.edits[0].text).toContain('Diterima: Sari');
    expect(tg.edits[0].keyboard?.[0][0].callback_data).toBe(`done:${id}`);
    expect(tg.edits[0].messageId).toBe(tg.sent[0].messageId);
  });

  it('double accept: only the first edits, the second does not throw or edit', async () => {
    const id = await create();
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Sari'));
    await expect(handleCallback(deps, cb('c2', `acc:${id}`, 'Budi'))).resolves.toBeUndefined();
    expect(tg.edits).toHaveLength(1);
    expect((await repo.getRequest(id))?.acceptedBy).toBe('Sari');
    expect(tg.answers.at(-1)?.id).toBe('c2');
  });

  it('two staff pressing accept at the same time: exactly one wins', async () => {
    const id = await create();
    await Promise.all([handleCallback(deps, cb('c1', `acc:${id}`, 'Sari')), handleCallback(deps, cb('c2', `acc:${id}`, 'Budi'))]);
    expect(tg.edits).toHaveLength(1);
  });

  it('done after accept finalizes and removes the keyboard', async () => {
    const id = await create();
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Sari'));
    advance(16);
    await handleCallback(deps, cb('c2', `done:${id}`, 'Budi'));
    expect(await repo.getRequest(id)).toMatchObject({ status: 'done', doneBy: 'Budi' });
    expect(tg.edits.at(-1)?.keyboard).toBeUndefined();
    expect(tg.edits.at(-1)?.text).toContain('Selesai: Budi');
  });

  it('done on a sent request is ignored', async () => {
    const id = await create();
    await handleCallback(deps, cb('c1', `done:${id}`));
    expect((await repo.getRequest(id))?.status).toBe('sent');
    expect(tg.edits).toHaveLength(0);
  });

  it('callback from an unregistered chat is ignored', async () => {
    const id = await create();
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Sari', '-999'));
    expect((await repo.getRequest(id))?.status).toBe('sent');
    expect(tg.edits).toHaveLength(0);
  });

  it('a registered chat cannot act on another department request', async () => {
    const id = await create('clean_room'); // housekeeping
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Dewi', FBS));
    expect((await repo.getRequest(id))?.status).toBe('sent');
  });

  it('garbage or unknown callback data is ignored without throwing', async () => {
    await expect(handleCallback(deps, cb('c1', 'garbage'))).resolves.toBeUndefined();
    await expect(handleCallback(deps, cb('c2', 'acc:does-not-exist'))).resolves.toBeUndefined();
    expect(tg.edits).toHaveLength(0);
  });

  it('a failing edit does not undo the saved transition or throw', async () => {
    const id = await create();
    tg.editMessage = async () => {
      throw new Error('Telegram API error: HTTP 500');
    };
    await expect(handleCallback(deps, cb('c1', `acc:${id}`))).resolves.toBeUndefined();
    expect((await repo.getRequest(id))?.status).toBe('accepted');
  });
});

describe('sendDueReminders', () => {
  it('sends one reminder as a reply to the original message once a request is older than 10 minutes', async () => {
    const id = await create();
    advance(11);
    expect(await sendDueReminders(deps)).toBe(1);
    const reminder = tg.sent[1];
    expect(reminder.chatId).toBe(HK);
    expect(reminder.replyTo).toBe(tg.sent[0].messageId);
    expect(reminder.text).toContain('101');
    expect((await repo.getRequest(id))?.remindedAt).not.toBeNull();
  });

  it('does not remind before 10 minutes', async () => {
    await create();
    advance(9);
    expect(await sendDueReminders(deps)).toBe(0);
    expect(tg.sent).toHaveLength(1);
  });

  it('a second call sends nothing', async () => {
    await create();
    advance(11);
    await sendDueReminders(deps);
    expect(await sendDueReminders(deps)).toBe(0);
    expect(tg.sent).toHaveLength(2);
  });

  it('two parallel runs send exactly one reminder', async () => {
    await create();
    advance(11);
    const counts = await Promise.all([sendDueReminders(deps), sendDueReminders(deps)]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    expect(tg.sent).toHaveLength(2);
  });

  it('accepted requests get no reminder', async () => {
    const id = await create();
    await handleCallback(deps, cb('c1', `acc:${id}`));
    advance(30);
    expect(await sendDueReminders(deps)).toBe(0);
  });

  it('one failing send does not stop the others', async () => {
    await create('clean_room');
    await create('room_service');
    advance(11);
    const original = tg.sendMessage.bind(tg);
    let calls = 0;
    tg.sendMessage = async (...args: Parameters<TelegramApi['sendMessage']>) => {
      calls += 1;
      if (calls === 1) throw new Error('boom');
      return original(...args);
    };
    expect(await sendDueReminders(deps)).toBe(1);
  });
});

describe('getRequestStatus', () => {
  it('returns status fields for a known id', async () => {
    const id = await create();
    expect(await getRequestStatus(deps, id)).toEqual({ status: 'sent', acceptedAt: null, doneAt: null });
  });

  it('returns null for unknown or malformed ids', async () => {
    expect(await getRequestStatus(deps, '3f2b1c9e-0a4d-4e8b-9c1d-2a7f5e6b8c90')).toBeNull();
    expect(await getRequestStatus(deps, "'; drop table requests;--")).toBeNull();
    expect(await getRequestStatus(deps, '')).toBeNull();
  });
});

describe('buildStats', () => {
  it('uses WIB day boundaries', async () => {
    clock.t = new Date('2026-11-24T16:59:00.000Z'); // 23:59 WIB, 24 Nov
    await create('clean_room');
    clock.t = new Date('2026-11-24T17:00:00.000Z'); // 00:00 WIB, 25 Nov
    await create('extra_bed');
    clock.t = new Date('2026-11-25T05:00:00.000Z');
    expect((await buildStats(deps, '2026-11-24')).total).toBe(1);
    expect((await buildStats(deps, '2026-11-25')).total).toBe(1);
  });
});

describe('loadEnv', () => {
  const full = {
    TELEGRAM_BOT_TOKEN: 'tok-secret-1',
    TELEGRAM_WEBHOOK_SECRET: 'whs-secret-2',
    TG_CHAT_HOUSEKEEPING: '-1001',
    TG_CHAT_FBS: '-1002',
    SUPABASE_URL: 'https://x.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'srk-secret-3',
    APP_BASE_URL: 'https://app.example.com',
    ADMIN_PASSWORD: 'pw-secret-4',
    COOKIE_SECRET: 'ck-secret-5',
    CRON_SECRET: 'cr-secret-6',
    STATS_TOKEN: 'st-secret-7',
  };

  it('returns typed config when everything is set', () => {
    const env = loadEnv(full);
    expect(env.chatHousekeeping).toBe('-1001');
    expect(env.supabaseUrl).toBe('https://x.supabase.co');
  });

  it('trims stray whitespace and newlines from values', () => {
    const env = loadEnv({ ...full, TG_CHAT_HOUSEKEEPING: ' -1001\n', TG_CHAT_FBS: '-1002 ' });
    expect(env.chatHousekeeping).toBe('-1001');
    expect(env.chatFbs).toBe('-1002');
  });

  it('treats a whitespace-only value as missing', () => {
    expect(() => loadEnv({ ...full, CRON_SECRET: '   \n' })).toThrow(/CRON_SECRET/);
  });

  it('names every missing variable and never prints values', () => {
    const partial = { ...full, TELEGRAM_BOT_TOKEN: undefined, CRON_SECRET: '' };
    let message = '';
    try {
      loadEnv(partial);
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain('TELEGRAM_BOT_TOKEN');
    expect(message).toContain('CRON_SECRET');
    for (const v of Object.values(full)) expect(message).not.toContain(v);
  });
});

describe('stale open requests', () => {
  it('a request left open for over 6 hours no longer blocks a new one and is closed as expired', async () => {
    const oldId = await create('clean_room');
    advance(7 * 60);
    const res = await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: true });
    expect((await repo.getRequest(oldId))?.status).toBe('expired');
  });

  it('a request open for under 6 hours still blocks a duplicate', async () => {
    await create('clean_room');
    advance(5 * 60);
    expect(await createRequest(deps, ROOM.qrToken, { type: 'clean_room' })).toMatchObject({ ok: false, code: 'rate_limited' });
  });

  it('staff pressing a button on an expired request changes nothing', async () => {
    const id = await create('clean_room');
    advance(7 * 60);
    await createRequest(deps, ROOM.qrToken, { type: 'clean_room' });
    await handleCallback(deps, cb('c1', `acc:${id}`, 'Sari'));
    expect((await repo.getRequest(id))?.status).toBe('expired');
    expect(tg.edits).toHaveLength(0);
  });
});
