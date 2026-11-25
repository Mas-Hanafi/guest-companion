import { generateQrToken } from './auth';

const ROOMS_PER_FLOOR = 12;

/** Kamar demo "Villa Senja": 101-112, 201-212, dst. Tiap kamar mendapat token QR acak. */
export function buildRooms(
  count: number,
  genToken: () => string = generateQrToken,
): { number: string; qrToken: string }[] {
  if (!Number.isFinite(count) || count <= 0) return [];
  return Array.from({ length: Math.floor(count) }, (_, i) => {
    const floor = 1 + Math.floor(i / ROOMS_PER_FLOOR);
    const index = (i % ROOMS_PER_FLOOR) + 1;
    return { number: `${floor}${String(index).padStart(2, '0')}`, qrToken: genToken() };
  });
}
