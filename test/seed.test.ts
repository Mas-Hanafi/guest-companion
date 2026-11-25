import { describe, expect, it } from 'vitest';
import { isPlausibleToken } from '../src/lib/auth';
import { buildRooms } from '../src/lib/rooms';
import { buildSetWebhookBody } from '../src/lib/webhook';

describe('buildRooms', () => {
  it('returns 24 unique numbers and unique plausible tokens', () => {
    const rooms = buildRooms(24);
    expect(rooms).toHaveLength(24);
    expect(new Set(rooms.map((r) => r.number)).size).toBe(24);
    expect(new Set(rooms.map((r) => r.qrToken)).size).toBe(24);
    for (const r of rooms) expect(isPlausibleToken(r.qrToken)).toBe(true);
  });

  it('numbers rooms by floor: 101-112 then 201-212', () => {
    const numbers = buildRooms(24).map((r) => r.number);
    expect(numbers[0]).toBe('101');
    expect(numbers[11]).toBe('112');
    expect(numbers[12]).toBe('201');
    expect(numbers[23]).toBe('212');
  });

  it('numbers are strings and a custom token generator is used', () => {
    const rooms = buildRooms(2, () => 'x'.repeat(22));
    expect(rooms.map((r) => r.number)).toEqual(['101', '102']);
    expect(rooms.every((r) => r.qrToken === 'x'.repeat(22))).toBe(true);
  });

  it('returns an empty list for zero or negative counts', () => {
    expect(buildRooms(0)).toEqual([]);
    expect(buildRooms(-3)).toEqual([]);
  });
});

describe('buildSetWebhookBody', () => {
  it('points at the webhook route and only asks for callback queries', () => {
    expect(buildSetWebhookBody('https://app.example.com', 'sec-123')).toEqual({
      url: 'https://app.example.com/api/telegram/webhook',
      secret_token: 'sec-123',
      allowed_updates: ['callback_query'],
    });
  });

  it('trims trailing slashes from the base URL', () => {
    expect(buildSetWebhookBody('https://app.example.com//', 's').url).toBe('https://app.example.com/api/telegram/webhook');
  });

  it('refuses non-https and local base URLs because Telegram cannot reach them', () => {
    expect(() => buildSetWebhookBody('http://app.example.com', 's')).toThrow(/https/i);
    expect(() => buildSetWebhookBody('https://localhost:3000', 's')).toThrow(/publik|public/i);
    expect(() => buildSetWebhookBody('', 's')).toThrow();
  });

  it('refuses an empty secret and a secret with characters Telegram rejects', () => {
    expect(() => buildSetWebhookBody('https://app.example.com', '')).toThrow();
    expect(() => buildSetWebhookBody('https://app.example.com', 'bad secret!')).toThrow();
  });
});
