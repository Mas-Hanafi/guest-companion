import type { InlineKeyboard, TelegramApi } from '../src/server/telegram';

/** Telegram palsu yang merekam panggilan. */
export class FakeTelegram implements TelegramApi {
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
