import { randomUUID } from 'node:crypto';
import type { RequestRow, Room, Status } from '../lib/types';
import { DuplicateOpenRequestError, type AdminFilter, type NewRequestRecord, type Repo } from './repo';

/** Implementasi memori untuk tes. Operasi cek-lalu-ubah berjalan sinkron sehingga atomik. */
export class InMemoryRepo implements Repo {
  private readonly rows = new Map<string, RequestRow>();
  private readonly rooms: Map<string, Room>;

  constructor(rooms: Room[] = []) {
    this.rooms = new Map(rooms.map((r) => [r.id, r]));
  }

  async findRoomByToken(token: string): Promise<Room | null> {
    for (const room of this.rooms.values()) if (room.qrToken === token) return room;
    return null;
  }

  async listRooms(): Promise<Room[]> {
    return [...this.rooms.values()].sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  }

  async listRequestsSince(roomId: string, sinceIso: string): Promise<RequestRow[]> {
    return [...this.rows.values()].filter((r) => r.roomId === roomId && r.createdAt >= sinceIso).map((r) => ({ ...r }));
  }

  async insertRequest(roomId: string, input: NewRequestRecord, createdAtIso: string): Promise<RequestRow> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`room not found: ${roomId}`);
    const hasOpen = [...this.rows.values()].some(
      (r) => r.roomId === roomId && r.type === input.type && (r.status === 'sent' || r.status === 'accepted'),
    );
    if (hasOpen) throw new DuplicateOpenRequestError();
    const row: RequestRow = {
      id: randomUUID(),
      roomId,
      roomNumber: room.number,
      type: input.type,
      department: input.department,
      quantity: input.quantity,
      note: input.note,
      status: 'sent',
      createdAt: createdAtIso,
      acceptedAt: null,
      acceptedBy: null,
      doneAt: null,
      doneBy: null,
      remindedAt: null,
      tgChatId: null,
      tgMessageId: null,
    };
    this.rows.set(row.id, row);
    return { ...row };
  }

  async setTelegramMessage(id: string, chatId: string, messageId: number): Promise<void> {
    const row = this.rows.get(id);
    if (row) Object.assign(row, { tgChatId: chatId, tgMessageId: messageId });
  }

  async markFailed(id: string): Promise<void> {
    const row = this.rows.get(id);
    if (row) row.status = 'failed';
  }

  async transition(
    id: string,
    from: Status,
    to: 'accepted' | 'done',
    by: string,
    atIso: string,
  ): Promise<RequestRow | null> {
    const row = this.rows.get(id);
    if (!row || row.status !== from) return null;
    row.status = to;
    if (to === 'accepted') Object.assign(row, { acceptedBy: by, acceptedAt: atIso });
    else Object.assign(row, { doneBy: by, doneAt: atIso });
    return { ...row };
  }

  async expireStale(olderThanIso: string): Promise<number> {
    let count = 0;
    for (const row of this.rows.values()) {
      if ((row.status === 'sent' || row.status === 'accepted') && row.createdAt <= olderThanIso) {
        row.status = 'expired';
        count += 1;
      }
    }
    return count;
  }

  async getRequest(id: string): Promise<RequestRow | null> {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  async listDueReminders(olderThanIso: string): Promise<RequestRow[]> {
    return [...this.rows.values()]
      .filter((r) => r.status === 'sent' && r.remindedAt === null && r.createdAt <= olderThanIso)
      .map((r) => ({ ...r }));
  }

  async markReminded(id: string, atIso: string): Promise<boolean> {
    const row = this.rows.get(id);
    if (!row || row.remindedAt !== null) return false;
    row.remindedAt = atIso;
    return true;
  }

  async listForAdmin(f: AdminFilter): Promise<RequestRow[]> {
    return [...this.rows.values()]
      .filter(
        (r) =>
          r.createdAt >= f.sinceIso &&
          (!f.department || r.department === f.department) &&
          (!f.status || r.status === f.status),
      )
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      .map((r) => ({ ...r }));
  }

  async listCreatedBetween(fromIso: string, toIso: string): Promise<RequestRow[]> {
    return [...this.rows.values()].filter((r) => r.createdAt >= fromIso && r.createdAt < toIso).map((r) => ({ ...r }));
  }
}
