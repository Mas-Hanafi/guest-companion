export type RequestType = 'clean_room' | 'change_linen' | 'extra_towel' | 'extra_bed' | 'room_service';
export type Department = 'housekeeping' | 'fbs';
/** expired = dibiarkan terbuka terlalu lama lalu ditutup otomatis (lihat STALE_OPEN_AFTER_HOURS). */
export type Status = 'sent' | 'accepted' | 'done' | 'failed' | 'expired';

export type Room = { id: string; number: string; qrToken: string };

export type NewRequestInput = { type: RequestType; quantity?: number; note?: string };

/** Semua waktu berupa string ISO 8601 (UTC). */
export type RequestRow = {
  id: string;
  roomId: string;
  roomNumber: string;
  type: RequestType;
  department: Department;
  quantity: number | null;
  note: string | null;
  status: Status;
  createdAt: string;
  acceptedAt: string | null;
  acceptedBy: string | null;
  doneAt: string | null;
  doneBy: string | null;
  remindedAt: string | null;
  tgChatId: string | null;
  tgMessageId: number | null;
};
