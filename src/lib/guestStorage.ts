const KEY = 'gc_recent_requests';
const MAX = 5;

function storage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    const s = (globalThis as { localStorage?: Storage }).localStorage;
    return s ?? null;
  } catch {
    return null; // mis. mode privat atau akses diblokir
  }
}

/** ID permintaan terbaru di perangkat ini (terbaru dulu). Tidak pernah melempar. */
export function recentRequestIds(): string[] {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberRequest(id: string): void {
  try {
    const next = [id, ...recentRequestIds().filter((x) => x !== id)].slice(0, MAX);
    storage()?.setItem(KEY, JSON.stringify(next));
  } catch {
    // penyimpanan penuh atau tidak tersedia: status tetap tampil selama halaman terbuka
  }
}
