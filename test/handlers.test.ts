import { beforeEach, describe, expect, it } from 'vitest';
import type { Room } from '../src/lib/types';
import { isAdminAuthed } from '../src/lib/admin';
import {
  adminLoginHandler,
  adminLogoutHandler,
  authorizeBearer,
  authorizeTelegramSecret,
  cronRemindersHandler,
  getStatusHandler,
  postRequestHandler,
  statsHandler,
  webhookHandler,
  type Container,
} from '../src/server/handlers';
import { InMemoryRepo } from '../src/server/repo.memory';
import { FakeTelegram } from './fakes';

const ROOM: Room = { id: 'room-1', number: '101', qrToken: 'tok-aaaaaaaaaaaaaaaaaaaaaa' };
const HK = '-1001';
const FBS = '-1002';
const T0 = new Date('2026-11-25T03:00:00.000Z');

let repo: InMemoryRepo;
let tg: FakeTelegram;
let clock: { t: Date };
let c: Container;

beforeEach(() => {
  repo = new InMemoryRepo([ROOM]);
  tg = new FakeTelegram();
  clock = { t: new Date(T0) };
  c = {
    deps: {
      repo,
      telegram: tg,
      now: () => new Date(clock.t),
      config: { chatByDepartment: { housekeeping: HK, fbs: FBS }, allowedChatIds: [HK, FBS] },
    },
    env: {
      telegramWebhookSecret: 'hook-secret',
      cronSecret: 'cron-secret',
      statsToken: 'stats-secret',
      adminPassword: 'pw-secret',
      cookieSecret: 'cookie-secret-123456789012',
      appBaseUrl: 'http://localhost',
    },
  };
});

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/x', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
const auth = (secret: string) => ({ authorization: `Bearer ${secret}` });

describe('authorizeBearer', () => {
  it('accepts only the exact bearer secret', () => {
    expect(authorizeBearer('Bearer s3cret', 's3cret')).toBe(true);
    for (const bad of [null, '', 'Bearer', 'Bearer ', 'Bearer wrong', 'Basic s3cret', 's3cret', 'bearer s3cret']) {
      expect(authorizeBearer(bad, 's3cret')).toBe(false);
    }
  });

  it('rejects everything when the configured secret is empty', () => {
    expect(authorizeBearer('Bearer ', '')).toBe(false);
  });
});

describe('authorizeTelegramSecret', () => {
  it('accepts only the exact header value', () => {
    expect(authorizeTelegramSecret('abc', 'abc')).toBe(true);
    expect(authorizeTelegramSecret(null, 'abc')).toBe(false);
    expect(authorizeTelegramSecret('abd', 'abc')).toBe(false);
    expect(authorizeTelegramSecret('', '')).toBe(false);
  });
});

describe('POST /api/requests', () => {
  it('returns 200 with id on success', async () => {
    const res = await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('sent');
    expect(typeof body.id).toBe('string');
  });

  it('maps error codes to HTTP statuses', async () => {
    expect((await postRequestHandler(json({ token: ROOM.qrToken, type: 'minibar' }), c)).status).toBe(400);
    expect((await postRequestHandler(json({ token: 'tok-zzzzzzzzzzzzzzzzzzzzzz', type: 'clean_room' }), c)).status).toBe(404);
    await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c);
    expect((await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c)).status).toBe(429);
    tg.failSend = true;
    expect((await postRequestHandler(json({ token: ROOM.qrToken, type: 'extra_bed' }), c)).status).toBe(502);
  });

  it('error responses carry a code and a message', async () => {
    const res = await postRequestHandler(json({ token: ROOM.qrToken, type: 'minibar' }), c);
    const body = await res.json();
    expect(body.code).toBe('invalid_input');
    expect(typeof body.message).toBe('string');
  });

  it('rejects invalid JSON and oversized bodies with 400', async () => {
    const bad = new Request('http://localhost/x', { method: 'POST', body: '{not json' });
    expect((await postRequestHandler(bad, c)).status).toBe(400);
    const big = json({ token: ROOM.qrToken, type: 'room_service', note: 'x'.repeat(10_000) });
    expect((await postRequestHandler(big, c)).status).toBe(400);
  });

  it('a missing token field is treated as an invalid token', async () => {
    expect((await postRequestHandler(json({ type: 'clean_room' }), c)).status).toBe(404);
  });
});

describe('GET /api/requests/[id]', () => {
  it('returns only status fields, never note or room number', async () => {
    const created = await (
      await postRequestHandler(json({ token: ROOM.qrToken, type: 'room_service', note: 'rahasia 101' }), c)
    ).json();
    const res = await getStatusHandler(created.id, c);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(['acceptedAt', 'doneAt', 'status']);
    expect(JSON.stringify(body)).not.toContain('rahasia');
    expect(JSON.stringify(body)).not.toContain('101');
  });

  it('unknown or malformed id gives the same generic 404', async () => {
    const a = await getStatusHandler('3f2b1c9e-0a4d-4e8b-9c1d-2a7f5e6b8c90', c);
    const b = await getStatusHandler("1; drop table requests", c);
    expect(a.status).toBe(404);
    expect(b.status).toBe(404);
    expect(await a.text()).toBe(await b.text());
  });
});

describe('POST /api/cron/reminders', () => {
  async function dueRequest() {
    await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c);
    clock.t = new Date(clock.t.getTime() + 11 * 60_000);
  }

  it('returns 401 without or with a wrong secret and does not call the service', async () => {
    await dueRequest();
    expect((await cronRemindersHandler(json({}), c)).status).toBe(401);
    expect((await cronRemindersHandler(json({}, auth('nope')), c)).status).toBe(401);
    expect(tg.sent).toHaveLength(1); // hanya pesan awal, tidak ada pengingat
  });

  it('sends reminders with the right secret and reports the count', async () => {
    await dueRequest();
    const res = await cronRemindersHandler(json({}, auth('cron-secret')), c);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 1 });
    expect(tg.sent).toHaveLength(2);
  });
});

describe('GET /api/stats/yesterday', () => {
  const get = (path: string, headers: Record<string, string> = {}) => new Request(`http://localhost${path}`, { headers });

  it('returns 401 without the stats token', async () => {
    expect((await statsHandler(get('/api/stats/yesterday'), c)).status).toBe(401);
    expect((await statsHandler(get('/api/stats/yesterday', auth('nope')), c)).status).toBe(401);
  });

  it('returns stats for yesterday (WIB) by default', async () => {
    await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c); // 25 Nov 10:00 WIB
    clock.t = new Date('2026-11-26T02:00:00.000Z'); // 26 Nov 09:00 WIB
    const res = await statsHandler(get('/api/stats/yesterday', auth('stats-secret')), c);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.date).toBe('2026-11-25');
    expect(body.total).toBe(1);
  });

  it('rejects a malformed date parameter', async () => {
    const res = await statsHandler(get('/api/stats/yesterday?date=hari-ini', auth('stats-secret')), c);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/telegram/webhook', () => {
  const hook = (body: unknown, secret?: string) =>
    json(body, secret === undefined ? {} : { 'x-telegram-bot-api-secret-token': secret });

  const callback = (data: string, chatId: number, name = 'Sari') => ({
    update_id: 1,
    callback_query: { id: 'cb1', data, from: { first_name: name }, message: { chat: { id: chatId }, message_id: 100 } },
  });

  it('returns 401 without the Telegram secret header', async () => {
    expect((await webhookHandler(hook({ update_id: 1 }), c)).status).toBe(401);
    expect((await webhookHandler(hook({ update_id: 1 }, 'wrong'), c)).status).toBe(401);
  });

  it('returns 200 for updates it ignores', async () => {
    const res = await webhookHandler(hook({ update_id: 2, message: { text: 'hai' } }, 'hook-secret'), c);
    expect(res.status).toBe(200);
  });

  it('returns 200 even for a body that is not JSON', async () => {
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': 'hook-secret' },
      body: 'oops',
    });
    expect((await webhookHandler(req, c)).status).toBe(200);
  });

  it('handles an accept callback from a registered chat', async () => {
    const created = await (await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c)).json();
    const res = await webhookHandler(hook(callback(`acc:${created.id}`, Number(HK)), 'hook-secret'), c);
    expect(res.status).toBe(200);
    expect((await repo.getRequest(created.id))?.status).toBe('accepted');
    expect((await repo.getRequest(created.id))?.acceptedBy).toBe('Sari');
  });

  it('ignores a callback from an unregistered chat but still returns 200', async () => {
    const created = await (await postRequestHandler(json({ token: ROOM.qrToken, type: 'clean_room' }), c)).json();
    const res = await webhookHandler(hook(callback(`acc:${created.id}`, -999), 'hook-secret'), c);
    expect(res.status).toBe(200);
    expect((await repo.getRequest(created.id))?.status).toBe('sent');
  });
});

describe('POST /api/admin/login and logout', () => {
  const loginReq = (body: Record<string, string>, headers: Record<string, string> = {}, url = 'http://localhost/api/admin/login') =>
    new Request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
      body: new URLSearchParams(body).toString(),
    });
  const cookieValue = (res: Response) => /gc_admin=([^;]+)/.exec(res.headers.get('set-cookie') ?? '')?.[1];

  it('wrong password redirects back to login with an error and sets no cookie', async () => {
    const res = await adminLoginHandler(loginReq({ password: 'nope' }), c, 0);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/admin/login?error=1');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('missing password field is treated as a failed login', async () => {
    const res = await adminLoginHandler(loginReq({}), c, 0);
    expect(res.headers.get('location')).toBe('/admin/login?error=1');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('correct password redirects to /admin with an HttpOnly SameSite=Strict session cookie', async () => {
    const res = await adminLoginHandler(loginReq({ password: 'pw-secret' }), c, 0);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/admin');
    const header = res.headers.get('set-cookie') ?? '';
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Strict/);
    expect(header).toMatch(/Path=\//);
    expect(header).not.toMatch(/Secure/); // http lokal
    expect(isAdminAuthed(cookieValue(res), 'cookie-secret-123456789012', clock.t)).toBe(true);
  });

  it('adds Secure on https', async () => {
    const res = await adminLoginHandler(loginReq({ password: 'pw-secret' }, {}, 'https://app.example/api/admin/login'), c, 0);
    expect(res.headers.get('set-cookie')).toMatch(/Secure/);
  });

  it('refuses a cross-origin login attempt', async () => {
    const res = await adminLoginHandler(loginReq({ password: 'pw-secret' }, { origin: 'https://evil.example' }), c, 0);
    expect(res.status).toBe(403);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('accepts a same-origin Origin header', async () => {
    const res = await adminLoginHandler(loginReq({ password: 'pw-secret' }, { origin: 'http://localhost' }), c, 0);
    expect(res.status).toBe(303);
  });

  it('logout clears the cookie and goes to login; cross-origin logout is refused', async () => {
    const res = await adminLogoutHandler(loginReq({}, {}, 'http://localhost/api/admin/logout'), c);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/admin/login');
    expect(res.headers.get('set-cookie')).toMatch(/Max-Age=0/);
    const bad = await adminLogoutHandler(loginReq({}, { origin: 'https://evil.example' }, 'http://localhost/api/admin/logout'), c);
    expect(bad.status).toBe(403);
  });
});
