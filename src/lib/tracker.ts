import { POLL_INTERVAL_MS } from './constants';
import type { Status } from './types';

export type StepKey = 'sent' | 'accepted' | 'done';
export type StepState = 'complete' | 'current' | 'pending' | 'failed';

const ORDER: StepKey[] = ['sent', 'accepted', 'done'];
const MAX_DELAY_MS = 30_000;

/** Tiga langkah pelacak status dan keadaan masing-masing. `failed` menandai langkah pertama gagal. */
export function trackerSteps(status: Status): { key: StepKey; state: StepState }[] {
  if (status === 'failed') {
    return ORDER.map((key, i) => ({ key, state: i === 0 ? 'failed' : 'pending' }));
  }
  const reached = ORDER.indexOf(status as StepKey);
  return ORDER.map((key, i) => {
    if (status === 'done') return { key, state: 'complete' };
    if (i < reached) return { key, state: 'complete' };
    if (i === reached) return { key, state: 'current' };
    return { key, state: 'pending' };
  });
}

export function isFinal(status: Status): boolean {
  return status === 'done' || status === 'failed' || status === 'expired';
}

/** Jeda polling berikutnya: interval dasar, digandakan tiap kegagalan beruntun, maksimal 30 detik. */
export function nextPollDelay(failures: number): number {
  const n = Number.isFinite(failures) && failures > 0 ? Math.floor(failures) : 0;
  return Math.min(POLL_INTERVAL_MS * 2 ** n, MAX_DELAY_MS);
}
