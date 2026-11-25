import type { RequestRow } from '../src/lib/types';

let seq = 0;

/** Pabrik baris permintaan untuk tes. Semua waktu ISO UTC. */
export function makeRow(p: Partial<RequestRow> = {}): RequestRow {
  seq += 1;
  return {
    id: `req-${seq}`,
    roomId: 'room-1',
    roomNumber: '101',
    type: 'clean_room',
    department: 'housekeeping',
    quantity: null,
    note: null,
    status: 'sent',
    createdAt: '2026-11-25T03:00:00.000Z',
    acceptedAt: null,
    acceptedBy: null,
    doneAt: null,
    doneBy: null,
    remindedAt: null,
    tgChatId: null,
    tgMessageId: null,
    ...p,
  };
}

export const iso = (s: string): string => new Date(s).toISOString();
