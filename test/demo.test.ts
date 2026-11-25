import { describe, expect, it } from 'vitest';
import { isPlausibleToken } from '../src/lib/auth';
import { createRequest } from '../src/server/services';
import { DEMO_ROOMS, createDemoContainer } from '../src/server/demo';

describe('demo mode', () => {
  it('has three rooms with unique, plausible QR tokens', () => {
    expect(DEMO_ROOMS).toHaveLength(3);
    expect(new Set(DEMO_ROOMS.map((r) => r.qrToken)).size).toBe(3);
    for (const room of DEMO_ROOMS) expect(isPlausibleToken(room.qrToken)).toBe(true);
  });

  it('runs a full request without any network or secrets', async () => {
    const logs: string[] = [];
    const c = createDemoContainer((line) => logs.push(line));
    const res = await createRequest(c.deps, DEMO_ROOMS[0].qrToken, { type: 'clean_room' });
    expect(res).toMatchObject({ ok: true, status: 'sent' });
    expect(logs.join('\n')).toContain('Kamar 101');
  });

  it('uses throwaway secrets that are clearly marked as demo', () => {
    const c = createDemoContainer(() => undefined);
    expect(c.env.cronSecret).toContain('demo');
    expect(c.env.telegramWebhookSecret).toContain('demo');
  });
});
