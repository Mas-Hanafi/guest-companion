import { describe, expect, it } from 'vitest';
import {
  createTelegramApi,
  escapeHtml,
  formatReminder,
  formatRequestMessage,
  keyboardFor,
} from '../src/server/telegram';
import { makeRow } from './factories';

const TOKEN = '123456:SECRET-TOKEN-VALUE';

type Call = { url: string; init: RequestInit; body: Record<string, unknown> };

function fakeFetch(status: number, json: unknown, calls: Call[] = []): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {}, body: init?.body ? JSON.parse(String(init.body)) : {} });
    return new Response(JSON.stringify(json), { status });
  }) as typeof fetch;
}

describe('escapeHtml', () => {
  it('escapes & < > and quotes', () => {
    expect(escapeHtml(`<b>"A&B"</b> it's`)).toBe('&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt; it&#39;s');
  });
});

describe('formatRequestMessage', () => {
  it('shows department, room, type, quantity, and WIB time', () => {
    const text = formatRequestMessage(
      makeRow({ type: 'extra_towel', quantity: 2, roomNumber: '112', createdAt: '2026-11-25T07:32:00.000Z' }),
    );
    expect(text).toContain('HOUSEKEEPING');
    expect(text).toContain('Kamar 112');
    expect(text).toContain('Handuk tambahan');
    expect(text).toContain('×2');
    expect(text).toContain('14:32'); // 07:32Z = 14:32 WIB
  });

  it('routes fbs label for room service and shows the note', () => {
    const text = formatRequestMessage(
      makeRow({ type: 'room_service', department: 'fbs', note: 'nasi goreng 2, teh panas 1' }),
    );
    expect(text).toContain('FBS');
    expect(text).toContain('nasi goreng 2, teh panas 1');
  });

  it('escapes a hostile note and staff name', () => {
    const text = formatRequestMessage(
      makeRow({
        status: 'accepted',
        note: '<script>alert(1)</script> & <b>',
        acceptedBy: '<i>Sari</i>',
        acceptedAt: '2026-11-25T03:04:00.000Z',
      }),
    );
    expect(text).not.toContain('<script>');
    expect(text).toContain('&lt;script&gt;');
    expect(text).toContain('&amp;');
    expect(text).toContain('&lt;i&gt;Sari&lt;/i&gt;');
  });

  it('shows accepted and done lines by status', () => {
    const accepted = formatRequestMessage(
      makeRow({ status: 'accepted', acceptedBy: 'Sari', acceptedAt: '2026-11-25T03:04:00.000Z' }),
    );
    expect(accepted).toContain('Diterima: Sari');
    expect(accepted).toContain('10:04');
    const done = formatRequestMessage(
      makeRow({
        status: 'done',
        acceptedBy: 'Sari',
        acceptedAt: '2026-11-25T03:04:00.000Z',
        doneBy: 'Budi',
        doneAt: '2026-11-25T03:20:00.000Z',
      }),
    );
    expect(done).toContain('Selesai: Budi');
    expect(done).toContain('10:20');
  });
});

describe('formatReminder', () => {
  it('names the room and request type', () => {
    const text = formatReminder(makeRow({ roomNumber: '105', type: 'change_linen' }));
    expect(text).toContain('105');
    expect(text).toContain('Ganti linen');
  });
});

describe('keyboardFor', () => {
  it('sent has only Terima with acc:<id>', () => {
    const kb = keyboardFor({ id: 'abc-1', status: 'sent' });
    expect(kb).toEqual([[{ text: '✅ Terima', callback_data: 'acc:abc-1' }]]);
  });

  it('accepted has only Selesai with done:<id>', () => {
    expect(keyboardFor({ id: 'abc-1', status: 'accepted' })).toEqual([
      [{ text: '🏁 Selesai', callback_data: 'done:abc-1' }],
    ]);
  });

  it('done and failed have no keyboard', () => {
    expect(keyboardFor({ id: 'x', status: 'done' })).toBeUndefined();
    expect(keyboardFor({ id: 'x', status: 'failed' })).toBeUndefined();
  });
});

describe('createTelegramApi', () => {
  it('sendMessage posts chat_id, text, parse_mode HTML, reply_markup and returns message_id', async () => {
    const calls: Call[] = [];
    const api = createTelegramApi(TOKEN, fakeFetch(200, { ok: true, result: { message_id: 77 } }, calls));
    const id = await api.sendMessage('-1001', 'halo', {
      keyboard: [[{ text: 'A', callback_data: 'acc:1' }]],
      replyToMessageId: 5,
    });
    expect(id).toBe(77);
    expect(calls[0].url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].body).toMatchObject({
      chat_id: '-1001',
      text: 'halo',
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: 'A', callback_data: 'acc:1' }]] },
      reply_parameters: { message_id: 5 },
    });
  });

  it('editMessage removes the keyboard when none is given', async () => {
    const calls: Call[] = [];
    const api = createTelegramApi(TOKEN, fakeFetch(200, { ok: true, result: true }, calls));
    await api.editMessage('-1001', 9, 'baru');
    expect(calls[0].url).toContain('/editMessageText');
    expect(calls[0].body).toMatchObject({ chat_id: '-1001', message_id: 9, text: 'baru', reply_markup: { inline_keyboard: [] } });
  });

  it('editMessage ignores "message is not modified"', async () => {
    const api = createTelegramApi(
      TOKEN,
      fakeFetch(400, { ok: false, description: 'Bad Request: message is not modified' }),
    );
    await expect(api.editMessage('-1001', 9, 'sama')).resolves.toBeUndefined();
  });

  it('answerCallback posts callback_query_id and text', async () => {
    const calls: Call[] = [];
    const api = createTelegramApi(TOKEN, fakeFetch(200, { ok: true, result: true }, calls));
    await api.answerCallback('cb1', 'Sudah diterima');
    expect(calls[0].url).toContain('/answerCallbackQuery');
    expect(calls[0].body).toMatchObject({ callback_query_id: 'cb1', text: 'Sudah diterima' });
  });

  it('errors include HTTP status and description but never the token', async () => {
    const api = createTelegramApi(TOKEN, fakeFetch(403, { ok: false, description: `Forbidden: bot ${TOKEN} blocked` }));
    const err = await api.sendMessage('1', 'x').then(
      () => null,
      (e: Error) => e,
    );
    expect(err?.message).toContain('403');
    expect(err?.message).toContain('Forbidden');
    expect(err?.message).not.toContain('SECRET-TOKEN-VALUE');
  });

  it('network failure error never includes the token', async () => {
    const failing = (async () => {
      throw new Error(`connect failed for https://api.telegram.org/bot${TOKEN}/sendMessage`);
    }) as typeof fetch;
    const err = await createTelegramApi(TOKEN, failing)
      .sendMessage('1', 'x')
      .then(
        () => null,
        (e: Error) => e,
      );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).not.toContain('SECRET-TOKEN-VALUE');
  });

  it('passes an abort signal', async () => {
    const calls: Call[] = [];
    await createTelegramApi(TOKEN, fakeFetch(200, { ok: true, result: { message_id: 1 } }, calls)).sendMessage('1', 'x');
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });
});
