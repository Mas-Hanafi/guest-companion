import type { Department, RequestRow, RequestType } from '../lib/types';

export type InlineKeyboard = { text: string; callback_data: string }[][];

export interface TelegramApi {
  /** Mengembalikan message_id. */
  sendMessage(
    chatId: string,
    text: string,
    opts?: { keyboard?: InlineKeyboard; replyToMessageId?: number },
  ): Promise<number>;
  editMessage(chatId: string, messageId: number, text: string, keyboard?: InlineKeyboard): Promise<void>;
  answerCallback(callbackId: string, text?: string): Promise<void>;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const TYPE_LABEL: Record<RequestType, string> = {
  clean_room: 'Bersihkan kamar',
  change_linen: 'Ganti linen',
  extra_towel: 'Handuk tambahan',
  extra_bed: 'Extra bed',
  room_service: 'Room service',
};

const TYPE_ICON: Record<RequestType, string> = {
  clean_room: '🧹',
  change_linen: '🛏',
  extra_towel: '🧺',
  extra_bed: '🛌',
  room_service: '🍽',
};

const DEPARTMENT_LABEL: Record<Department, string> = { housekeeping: 'HOUSEKEEPING', fbs: 'FBS' };

export function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wibTime(iso: string): string {
  return new Date(Date.parse(iso) + WIB_OFFSET_MS).toISOString().slice(11, 16);
}

function typeText(r: Pick<RequestRow, 'type' | 'quantity'>): string {
  return r.quantity ? `${TYPE_LABEL[r.type]} ×${r.quantity}` : TYPE_LABEL[r.type];
}

export function keyboardFor(r: Pick<RequestRow, 'id' | 'status'>): InlineKeyboard | undefined {
  if (r.status === 'sent') return [[{ text: '✅ Terima', callback_data: `acc:${r.id}` }]];
  if (r.status === 'accepted') return [[{ text: '🏁 Selesai', callback_data: `done:${r.id}` }]];
  return undefined;
}

/** Pesan grup staf (HTML Telegram). Semua teks dari pengguna di-escape. */
export function formatRequestMessage(r: RequestRow): string {
  const lines = [
    `${TYPE_ICON[r.type]} <b>${DEPARTMENT_LABEL[r.department]}</b> · Kamar ${escapeHtml(r.roomNumber)} · ${wibTime(r.createdAt)}`,
    escapeHtml(typeText(r)),
  ];
  if (r.note) lines.push(`Catatan: <i>${escapeHtml(r.note)}</i>`);
  if (r.acceptedAt && r.acceptedBy) lines.push(`✅ Diterima: ${escapeHtml(r.acceptedBy)} · ${wibTime(r.acceptedAt)}`);
  if (r.doneAt && r.doneBy) lines.push(`🏁 Selesai: ${escapeHtml(r.doneBy)} · ${wibTime(r.doneAt)}`);
  return lines.join('\n');
}

export function formatReminder(r: RequestRow): string {
  return `⏰ <b>Pengingat</b>: permintaan Kamar ${escapeHtml(r.roomNumber)} (${escapeHtml(typeText(r))}) belum diterima. Mohon segera ditangani.`;
}

class TelegramError extends Error {
  constructor(
    readonly status: number,
    readonly description: string,
  ) {
    super(`Telegram API error: HTTP ${status}${description ? ` (${description})` : ''}`);
  }
}

/** Klien Telegram. Pesan error tidak pernah memuat token. */
export function createTelegramApi(token: string, fetchImpl: typeof fetch = fetch): TelegramApi {
  async function call(method: string, body: Record<string, unknown>): Promise<unknown> {
    let res: Response;
    try {
      res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error('Telegram API tidak bisa dihubungi (kesalahan jaringan)');
    }
    let json: { ok?: boolean; description?: unknown; result?: unknown } = {};
    try {
      json = (await res.json()) as typeof json;
    } catch {
      // badan respons bukan JSON: cukup pakai status HTTP
    }
    if (!res.ok || json.ok === false) {
      const description = typeof json.description === 'string' ? json.description.replaceAll(token, '***') : '';
      throw new TelegramError(res.status, description);
    }
    return json.result;
  }

  return {
    async sendMessage(chatId, text, opts = {}) {
      const result = (await call('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        ...(opts.keyboard ? { reply_markup: { inline_keyboard: opts.keyboard } } : {}),
        ...(opts.replyToMessageId ? { reply_parameters: { message_id: opts.replyToMessageId } } : {}),
      })) as { message_id: number };
      return result.message_id;
    },

    async editMessage(chatId, messageId, text, keyboard) {
      try {
        await call('editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          text,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: keyboard ?? [] },
        });
      } catch (err) {
        if (err instanceof TelegramError && err.description.includes('message is not modified')) return;
        throw err;
      }
    },

    async answerCallback(callbackId, text) {
      await call('answerCallbackQuery', { callback_query_id: callbackId, ...(text ? { text } : {}) });
    },
  };
}
