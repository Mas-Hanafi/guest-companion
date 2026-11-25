import { MAX_NOTE_LENGTH, QTY_MAX, QTY_MIN, REQUEST_TYPES, TYPE_TO_DEPARTMENT } from './constants';
import type { Department, NewRequestInput, RequestType } from './types';

export type ValidationResult = { ok: true; value: NewRequestInput } | { ok: false; error: string };

export function departmentFor(type: RequestType): Department {
  return TYPE_TO_DEPARTMENT[type];
}

function isRequestType(v: unknown): v is RequestType {
  return typeof v === 'string' && (REQUEST_TYPES as readonly string[]).includes(v);
}

/** Validasi input tamu di batas sistem. Tidak percaya data dari klien. */
export function validateRequestInput(input: unknown): ValidationResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, error: 'Permintaan tidak valid.' };
  }
  const { type, quantity, note } = input as Record<string, unknown>;
  if (!isRequestType(type)) {
    return { ok: false, error: 'Jenis permintaan tidak dikenal.' };
  }

  const value: NewRequestInput = { type };

  if (type === 'extra_towel') {
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < QTY_MIN || quantity > QTY_MAX) {
      return { ok: false, error: `Jumlah handuk harus ${QTY_MIN}-${QTY_MAX}.` };
    }
    value.quantity = quantity;
  }

  if (note !== undefined && note !== null) {
    if (typeof note !== 'string') return { ok: false, error: 'Catatan tidak valid.' };
    const trimmed = note.trim();
    if (trimmed.length > MAX_NOTE_LENGTH) {
      return { ok: false, error: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.` };
    }
    if (trimmed.length > 0) value.note = trimmed;
  }

  if (type === 'room_service' && !value.note) {
    return { ok: false, error: 'Tulis pesanan room service Anda.' };
  }

  return { ok: true, value };
}
