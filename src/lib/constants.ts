import type { Department, RequestType } from './types';

export const REMINDER_AFTER_MIN = 10;
export const MAX_PER_HOUR = 10;
export const MAX_NOTE_LENGTH = 200;
export const QTY_MIN = 1;
export const QTY_MAX = 5;
export const POLL_INTERVAL_MS = 5000;
export const QR_TOKEN_MIN_LENGTH = 22;
/** Permintaan terbuka (sent/accepted) lebih tua dari ini ditutup otomatis sebagai `expired`. */
export const STALE_OPEN_AFTER_HOURS = 6;

/** Properti fiktif untuk demo. Ganti untuk properti sungguhan. */
export const PROPERTY_NAME = 'Villa Senja';

export const REQUEST_TYPES: readonly RequestType[] = [
  'clean_room',
  'change_linen',
  'extra_towel',
  'extra_bed',
  'room_service',
];

export const TYPE_TO_DEPARTMENT: Record<RequestType, Department> = {
  clean_room: 'housekeeping',
  change_linen: 'housekeeping',
  extra_towel: 'housekeeping',
  extra_bed: 'housekeeping',
  room_service: 'fbs',
};
