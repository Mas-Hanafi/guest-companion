import { afterEach, describe, expect, it } from 'vitest';
import { getInitialLang, messages } from '../src/i18n/messages';
import { recentRequestIds, rememberRequest } from '../src/lib/guestStorage';

describe('messages', () => {
  it('id and en have exactly the same keys', () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.id).sort());
  });

  it('no message is empty', () => {
    for (const lang of ['id', 'en'] as const) {
      for (const [key, value] of Object.entries(messages[lang])) {
        expect(value.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('covers every request type, status and error code the UI can show', () => {
    const keys = Object.keys(messages.id);
    for (const k of [
      'type_clean_room',
      'type_change_linen',
      'type_extra_towel',
      'type_extra_bed',
      'type_room_service',
      'status_sent',
      'status_accepted',
      'status_done',
      'status_failed',
      'err_invalid_input',
      'err_invalid_token',
      'err_rate_limited',
      'err_telegram_failed',
      'err_network',
    ]) {
      expect(keys).toContain(k);
    }
  });
});

describe('getInitialLang', () => {
  it('defaults to id', () => {
    expect(getInitialLang(null)).toBe('id');
    expect(getInitialLang('')).toBe('id');
    expect(getInitialLang('id-ID,id;q=0.9,en;q=0.8')).toBe('id');
    expect(getInitialLang('fr-FR,fr;q=0.9')).toBe('id');
  });

  it('picks en only when English is the first preference', () => {
    expect(getInitialLang('en-US,en;q=0.9')).toBe('en');
    expect(getInitialLang('en')).toBe('en');
    expect(getInitialLang('EN-gb')).toBe('en');
  });
});

describe('guestStorage', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });

  function install(store: Record<string, string>) {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      },
    });
  }

  it('remembers requests newest first, without duplicates, capped at 5', () => {
    install({});
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'c']) rememberRequest(id);
    expect(recentRequestIds()).toEqual(['c', 'f', 'e', 'd', 'b']);
  });

  it('survives unavailable localStorage without throwing', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    expect(() => rememberRequest('x')).not.toThrow();
    expect(recentRequestIds()).toEqual([]);
  });

  it('ignores corrupt stored data', () => {
    install({ gc_recent_requests: '{not json' });
    expect(recentRequestIds()).toEqual([]);
    install({ gc_recent_requests: JSON.stringify({ a: 1 }) });
    expect(recentRequestIds()).toEqual([]);
  });

  it('works when localStorage does not exist at all', () => {
    Reflect.deleteProperty(globalThis, 'localStorage');
    expect(() => rememberRequest('x')).not.toThrow();
    expect(recentRequestIds()).toEqual([]);
  });
});
