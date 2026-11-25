import { describe, expect, it } from 'vitest';
import { isFinal, nextPollDelay, trackerSteps } from '../src/lib/tracker';

describe('trackerSteps', () => {
  const states = (s: Parameters<typeof trackerSteps>[0]) => trackerSteps(s).map((x) => x.state);

  it('lists the three steps in order', () => {
    expect(trackerSteps('sent').map((x) => x.key)).toEqual(['sent', 'accepted', 'done']);
  });

  it('sent: first step current, rest pending', () => {
    expect(states('sent')).toEqual(['current', 'pending', 'pending']);
  });

  it('accepted: first complete, second current', () => {
    expect(states('accepted')).toEqual(['complete', 'current', 'pending']);
  });

  it('done: everything complete', () => {
    expect(states('done')).toEqual(['complete', 'complete', 'complete']);
  });

  it('failed: first step failed, rest pending', () => {
    expect(states('failed')).toEqual(['failed', 'pending', 'pending']);
  });
});

describe('expired status', () => {
  it('shows no progress on any step', () => {
    expect(trackerSteps('expired').map((x) => x.state)).toEqual(['pending', 'pending', 'pending']);
  });
});

describe('isFinal', () => {
  it('done and failed are final, sent and accepted are not', () => {
    expect(isFinal('done')).toBe(true);
    expect(isFinal('failed')).toBe(true);
    expect(isFinal('expired')).toBe(true);
    expect(isFinal('sent')).toBe(false);
    expect(isFinal('accepted')).toBe(false);
  });
});

describe('nextPollDelay', () => {
  it('uses the base interval with no failures', () => {
    expect(nextPollDelay(0)).toBe(5000);
  });

  it('backs off after failures and caps at 30 seconds', () => {
    expect(nextPollDelay(1)).toBe(10000);
    expect(nextPollDelay(2)).toBe(20000);
    expect(nextPollDelay(3)).toBe(30000);
    expect(nextPollDelay(50)).toBe(30000);
  });

  it('treats negative or non-finite counts as zero failures', () => {
    expect(nextPollDelay(-3)).toBe(5000);
    expect(nextPollDelay(Number.NaN)).toBe(5000);
  });
});
