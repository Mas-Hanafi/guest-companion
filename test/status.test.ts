import { describe, expect, it } from 'vitest';
import { nextStatus, parseCallbackData } from '../src/lib/status';

describe('nextStatus', () => {
  it('sent + accept -> accepted', () => {
    expect(nextStatus('sent', 'accept')).toBe('accepted');
  });

  it('accepted + done -> done', () => {
    expect(nextStatus('accepted', 'done')).toBe('done');
  });

  it('sent + done is rejected', () => {
    expect(nextStatus('sent', 'done')).toBeNull();
  });

  it('accepted + accept is rejected (double press)', () => {
    expect(nextStatus('accepted', 'accept')).toBeNull();
  });

  it('done and failed accept nothing', () => {
    for (const s of ['done', 'failed'] as const) {
      expect(nextStatus(s, 'accept')).toBeNull();
      expect(nextStatus(s, 'done')).toBeNull();
    }
  });
});

describe('parseCallbackData', () => {
  it('parses acc and done', () => {
    expect(parseCallbackData('acc:3f2b1c9e-0a4d-4e8b-9c1d-2a7f5e6b8c90')).toEqual({
      action: 'accept',
      id: '3f2b1c9e-0a4d-4e8b-9c1d-2a7f5e6b8c90',
    });
    expect(parseCallbackData('done:abc-123')).toEqual({ action: 'done', id: 'abc-123' });
  });

  it('rejects garbage, empty id, unknown prefixes, and extra segments', () => {
    for (const bad of ['', 'acc:', 'acc', 'foo:123', 'ACC:123', 'acc:123:456', 'acc:../etc', 'acc: 123', 'done:']) {
      expect(parseCallbackData(bad)).toBeNull();
    }
  });
});
