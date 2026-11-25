import type { Department, RequestRow, RequestType, Room, Status } from '../lib/types';

/** Dilempar `insertRequest` bila kamar itu sudah punya permintaan terbuka (sent/accepted) berjenis sama. */
export class DuplicateOpenRequestError extends Error {
  constructor() {
    super('open request of the same type already exists for this room');
  }
}

export type AdminFilter = { sinceIso: string; department?: Department; status?: Status };

export type NewRequestRecord = {
  type: RequestType;
  department: Department;
  quantity: number | null;
  note: string | null;
};

/**
 * Akses data. Semantik wajib:
 * - `transition` atomik: berhasil hanya bila status saat ini == `from`, selain itu null.
 * - `markReminded` true hanya untuk pemanggil pertama.
 * - `listDueReminders`: hanya status `sent`, `remindedAt` kosong, `createdAt <= olderThanIso`.
 */
export interface Repo {
  findRoomByToken(token: string): Promise<Room | null>;
  /** Semua kamar, urut nomor. Untuk halaman cetak QR admin. */
  listRooms(): Promise<Room[]>;
  listRequestsSince(roomId: string, sinceIso: string): Promise<RequestRow[]>;
  insertRequest(roomId: string, input: NewRequestRecord, createdAtIso: string): Promise<RequestRow>;
  setTelegramMessage(id: string, chatId: string, messageId: number): Promise<void>;
  markFailed(id: string): Promise<void>;
  transition(
    id: string,
    from: Status,
    to: 'accepted' | 'done',
    by: string,
    atIso: string,
  ): Promise<RequestRow | null>;
  getRequest(id: string): Promise<RequestRow | null>;
  /** Tutup permintaan sent/accepted yang dibuat pada atau sebelum `olderThanIso`. Mengembalikan jumlahnya. */
  expireStale(olderThanIso: string): Promise<number>;
  listDueReminders(olderThanIso: string): Promise<RequestRow[]>;
  markReminded(id: string, atIso: string): Promise<boolean>;
  listForAdmin(filter: AdminFilter): Promise<RequestRow[]>;
  /** Inklusif `fromIso`, eksklusif `toIso`. */
  listCreatedBetween(fromIso: string, toIso: string): Promise<RequestRow[]>;
}
