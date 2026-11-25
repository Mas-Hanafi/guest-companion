import { isPlausibleToken } from '../lib/auth';
import { REMINDER_AFTER_MIN, STALE_OPEN_AFTER_HOURS } from '../lib/constants';
import { checkRateLimit } from '../lib/rateLimit';
import { computeStats, wibDayRange, type StatsResponse } from '../lib/stats';
import { nextStatus, parseCallbackData } from '../lib/status';
import type { Department, Status } from '../lib/types';
import { departmentFor, validateRequestInput } from '../lib/validation';
import { DuplicateOpenRequestError, type Repo } from './repo';
import { formatReminder, formatRequestMessage, keyboardFor, type TelegramApi } from './telegram';

export type Deps = {
  repo: Repo;
  telegram: TelegramApi;
  now: () => Date;
  config: { chatByDepartment: Record<Department, string>; allowedChatIds: string[] };
};

export type CreateResult =
  | { ok: true; id: string; status: Status }
  | {
      ok: false;
      code: 'invalid_token' | 'invalid_input' | 'rate_limited' | 'telegram_failed';
      message: string;
    };

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RATE_MESSAGE = {
  open_exists: 'Permintaan serupa sedang diproses. Mohon tunggu sebentar.',
  hourly_limit: 'Terlalu banyak permintaan. Silakan hubungi resepsionis.',
} as const;

/** Urutan: token -> validasi -> batas laju -> simpan -> kirim ke Telegram. */
export async function createRequest(deps: Deps, token: string, input: unknown): Promise<CreateResult> {
  const invalidToken: CreateResult = { ok: false, code: 'invalid_token', message: 'QR tidak valid.' };
  if (!isPlausibleToken(token)) return invalidToken;
  const room = await deps.repo.findRoomByToken(token);
  if (!room) return invalidToken;

  const parsed = validateRequestInput(input);
  if (!parsed.ok) return { ok: false, code: 'invalid_input', message: parsed.error };

  const now = deps.now();
  // Permintaan yang dibiarkan terbuka terlalu lama tidak boleh mengunci kamar selamanya.
  await deps.repo.expireStale(new Date(now.getTime() - STALE_OPEN_AFTER_HOURS * 60 * MIN_MS).toISOString());
  const history = await deps.repo.listRequestsSince(room.id, new Date(now.getTime() - DAY_MS).toISOString());
  const limit = checkRateLimit(history, parsed.value.type, now);
  if (!limit.allowed) return { ok: false, code: 'rate_limited', message: RATE_MESSAGE[limit.reason] };

  const department = departmentFor(parsed.value.type);
  let row;
  try {
    row = await deps.repo.insertRequest(
      room.id,
      {
        type: parsed.value.type,
        department,
        quantity: parsed.value.quantity ?? null,
        note: parsed.value.note ?? null,
      },
      now.toISOString(),
    );
  } catch (err) {
    if (err instanceof DuplicateOpenRequestError) {
      return { ok: false, code: 'rate_limited', message: RATE_MESSAGE.open_exists };
    }
    throw err;
  }

  const chatId = deps.config.chatByDepartment[department];
  try {
    const messageId = await deps.telegram.sendMessage(chatId, formatRequestMessage(row), {
      keyboard: keyboardFor(row),
    });
    await deps.repo.setTelegramMessage(row.id, chatId, messageId);
  } catch {
    await deps.repo.markFailed(row.id);
    return {
      ok: false,
      code: 'telegram_failed',
      message: 'Gagal terkirim. Coba lagi atau hubungi resepsionis.',
    };
  }
  return { ok: true, id: row.id, status: 'sent' };
}

/** Callback tombol dari grup staf. Selalu idempoten dan tidak melempar untuk input buruk. */
export async function handleCallback(
  deps: Deps,
  cb: { id: string; data: string; fromName: string; chatId: string },
): Promise<void> {
  if (!deps.config.allowedChatIds.includes(cb.chatId)) return;
  const parsed = parseCallbackData(cb.data);
  if (!parsed) return;

  const row = await deps.repo.getRequest(parsed.id);
  if (!row || row.tgChatId !== cb.chatId) return;

  const to = nextStatus(row.status, parsed.action);
  const updated = to ? await deps.repo.transition(row.id, row.status, to, cb.fromName, deps.now().toISOString()) : null;
  if (!updated) {
    await deps.telegram.answerCallback(cb.id, 'Sudah diproses.').catch(() => undefined);
    return;
  }

  if (updated.tgMessageId !== null) {
    try {
      await deps.telegram.editMessage(cb.chatId, updated.tgMessageId, formatRequestMessage(updated), keyboardFor(updated));
    } catch {
      // status sudah tersimpan; gagal mengedit pesan tidak boleh membatalkannya
    }
  }
  await deps.telegram.answerCallback(cb.id, to === 'accepted' ? 'Diterima.' : 'Selesai.').catch(() => undefined);
}

/** Kirim pengingat sekali per permintaan `sent` yang lebih tua dari 10 menit. Mengembalikan jumlah terkirim. */
export async function sendDueReminders(deps: Deps): Promise<number> {
  const now = deps.now();
  const cutoff = new Date(now.getTime() - REMINDER_AFTER_MIN * MIN_MS).toISOString();
  const due = await deps.repo.listDueReminders(cutoff);
  let sent = 0;
  for (const row of due) {
    // markReminded true hanya untuk pemanggil pertama: dua cron bersamaan tidak menggandakan pesan.
    if (!(await deps.repo.markReminded(row.id, now.toISOString()))) continue;
    try {
      await deps.telegram.sendMessage(row.tgChatId ?? deps.config.chatByDepartment[row.department], formatReminder(row), {
        replyToMessageId: row.tgMessageId ?? undefined,
      });
      sent += 1;
    } catch {
      // satu kegagalan tidak boleh menghentikan permintaan lain
    }
  }
  return sent;
}

export async function getRequestStatus(
  deps: Deps,
  id: string,
): Promise<{ status: Status; acceptedAt: string | null; doneAt: string | null } | null> {
  if (!UUID_RE.test(id)) return null;
  const row = await deps.repo.getRequest(id);
  return row ? { status: row.status, acceptedAt: row.acceptedAt, doneAt: row.doneAt } : null;
}

export async function buildStats(deps: Deps, date: string): Promise<StatsResponse> {
  const { fromIso, toIso } = wibDayRange(date);
  const rows = await deps.repo.listCreatedBetween(fromIso, toIso);
  return computeStats(rows, date, deps.now());
}
