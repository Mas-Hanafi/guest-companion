import type { Status } from './types';

export type CallbackAction = 'accept' | 'done';

/** Transisi sah: sent -> accepted -> done. Selainnya null (diabaikan, idempoten). */
export function nextStatus(current: Status, action: CallbackAction): 'accepted' | 'done' | null {
  if (current === 'sent' && action === 'accept') return 'accepted';
  if (current === 'accepted' && action === 'done') return 'done';
  return null;
}

const CALLBACK_RE = /^(acc|done):([A-Za-z0-9-]{1,60})$/;

/** callback_data Telegram: `acc:<id>` atau `done:<id>` (id = uuid). */
export function parseCallbackData(data: string): { action: CallbackAction; id: string } | null {
  const m = CALLBACK_RE.exec(data);
  if (!m) return null;
  return { action: m[1] === 'acc' ? 'accept' : 'done', id: m[2] };
}
