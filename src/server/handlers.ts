import { safeEqual } from '../lib/auth';
import { toWibDate } from '../lib/stats';
import type { AppEnv } from './env';
import { buildStats, createRequest, getRequestStatus, handleCallback, sendDueReminders, type CreateResult, type Deps } from './services';

/** Semua dependensi rute. Pada produksi dirakit `container.ts`; pada tes diisi palsu. */
export type Container = {
  deps: Deps;
  env: Pick<AppEnv, 'telegramWebhookSecret' | 'cronSecret' | 'statsToken'>;
};

const MAX_BODY_CHARS = 4096;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STATUS_BY_CODE: Record<Extract<CreateResult, { ok: false }>['code'], number> = {
  invalid_input: 400,
  invalid_token: 404,
  rate_limited: 429,
  telegram_failed: 502,
};

export function authorizeBearer(header: string | null, secret: string): boolean {
  if (!secret || !header || !header.startsWith('Bearer ')) return false;
  const token = header.slice('Bearer '.length);
  return token.length > 0 && safeEqual(token, secret);
}

export function authorizeTelegramSecret(header: string | null, secret: string): boolean {
  return header !== null && secret !== '' && safeEqual(header, secret);
}

const unauthorized = () => Response.json({ error: 'unauthorized' }, { status: 401 });

async function readJson(req: Request): Promise<unknown | undefined> {
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) return undefined;
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export async function postRequestHandler(req: Request, c: Container): Promise<Response> {
  const body = await readJson(req);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return Response.json({ code: 'invalid_input', message: 'Permintaan tidak valid.' }, { status: 400 });
  }
  const token = typeof (body as { token?: unknown }).token === 'string' ? (body as { token: string }).token : '';
  const result = await createRequest(c.deps, token, body);
  if (result.ok) return Response.json({ id: result.id, status: result.status });
  return Response.json({ code: result.code, message: result.message }, { status: STATUS_BY_CODE[result.code] });
}

/** Hanya status. Tidak pernah mengembalikan catatan atau nomor kamar. */
export async function getStatusHandler(id: string, c: Container): Promise<Response> {
  const status = await getRequestStatus(c.deps, id);
  if (!status) return Response.json({ error: 'not_found' }, { status: 404 });
  return Response.json(status);
}

type TelegramUpdate = {
  callback_query?: {
    id?: unknown;
    data?: unknown;
    from?: { first_name?: unknown };
    message?: { chat?: { id?: unknown } };
  };
};

export async function webhookHandler(req: Request, c: Container): Promise<Response> {
  if (!authorizeTelegramSecret(req.headers.get('x-telegram-bot-api-secret-token'), c.env.telegramWebhookSecret)) {
    return unauthorized();
  }
  const update = (await readJson(req)) as TelegramUpdate | undefined;
  const cq = update?.callback_query;
  const chatId = cq?.message?.chat?.id;
  if (cq && typeof cq.id === 'string' && typeof cq.data === 'string' && chatId !== undefined && chatId !== null) {
    const fromName = typeof cq.from?.first_name === 'string' && cq.from.first_name ? cq.from.first_name : 'Staf';
    try {
      await handleCallback(c.deps, { id: cq.id, data: cq.data, fromName, chatId: String(chatId) });
    } catch (err) {
      // Selalu 200 agar Telegram tidak mengulang tanpa henti; cukup catat pesannya.
      console.error('webhook handler error:', err instanceof Error ? err.message : 'unknown');
    }
  }
  return Response.json({ ok: true });
}

export async function cronRemindersHandler(req: Request, c: Container): Promise<Response> {
  if (!authorizeBearer(req.headers.get('authorization'), c.env.cronSecret)) return unauthorized();
  const sent = await sendDueReminders(c.deps);
  return Response.json({ sent });
}

export async function statsHandler(req: Request, c: Container): Promise<Response> {
  if (!authorizeBearer(req.headers.get('authorization'), c.env.statsToken)) return unauthorized();
  const param = new URL(req.url).searchParams.get('date');
  if (param !== null && !DATE_RE.test(param)) {
    return Response.json({ error: 'invalid_date' }, { status: 400 });
  }
  const date = param ?? toWibDate(new Date(c.deps.now().getTime() - DAY_MS));
  return Response.json(await buildStats(c.deps, date));
}
