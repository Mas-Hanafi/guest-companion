import { describe, expect, it } from 'vitest';
import { departmentFor, validateRequestInput } from '../src/lib/validation';

describe('validateRequestInput', () => {
  it('accepts each of the five request types', () => {
    expect(validateRequestInput({ type: 'clean_room' })).toEqual({ ok: true, value: { type: 'clean_room' } });
    expect(validateRequestInput({ type: 'change_linen' }).ok).toBe(true);
    expect(validateRequestInput({ type: 'extra_towel', quantity: 2 }).ok).toBe(true);
    expect(validateRequestInput({ type: 'extra_bed' }).ok).toBe(true);
    expect(validateRequestInput({ type: 'room_service', note: 'nasi goreng 2' }).ok).toBe(true);
  });

  it('rejects unknown type', () => {
    expect(validateRequestInput({ type: 'minibar' }).ok).toBe(false);
    expect(validateRequestInput({}).ok).toBe(false);
  });

  it('extra_towel requires quantity 1-5', () => {
    for (const q of [undefined, 0, 6, 2.5, '3', -1, NaN]) {
      expect(validateRequestInput({ type: 'extra_towel', quantity: q }).ok).toBe(false);
    }
    expect(validateRequestInput({ type: 'extra_towel', quantity: 1 })).toEqual({
      ok: true,
      value: { type: 'extra_towel', quantity: 1 },
    });
    expect(validateRequestInput({ type: 'extra_towel', quantity: 5 }).ok).toBe(true);
  });

  it('quantity is ignored for non-towel types', () => {
    expect(validateRequestInput({ type: 'clean_room', quantity: 99 })).toEqual({
      ok: true,
      value: { type: 'clean_room' },
    });
  });

  it('room_service requires a non-empty note', () => {
    expect(validateRequestInput({ type: 'room_service' }).ok).toBe(false);
    expect(validateRequestInput({ type: 'room_service', note: '   ' }).ok).toBe(false);
  });

  it('note longer than 200 chars is rejected', () => {
    expect(validateRequestInput({ type: 'clean_room', note: 'a'.repeat(200) }).ok).toBe(true);
    expect(validateRequestInput({ type: 'clean_room', note: 'a'.repeat(201) }).ok).toBe(false);
  });

  it('note is trimmed and empty notes are dropped', () => {
    expect(validateRequestInput({ type: 'clean_room', note: '  halo  ' })).toEqual({
      ok: true,
      value: { type: 'clean_room', note: 'halo' },
    });
    expect(validateRequestInput({ type: 'clean_room', note: '   ' })).toEqual({
      ok: true,
      value: { type: 'clean_room' },
    });
  });

  it('rejects a non-string note', () => {
    expect(validateRequestInput({ type: 'clean_room', note: 42 }).ok).toBe(false);
  });

  it('rejects non-object input (null, string, array, number)', () => {
    for (const v of [null, undefined, 'clean_room', ['clean_room'], 7]) {
      expect(validateRequestInput(v).ok).toBe(false);
    }
  });
});

describe('departmentFor', () => {
  it('maps housekeeping types and room_service to fbs', () => {
    expect(departmentFor('clean_room')).toBe('housekeeping');
    expect(departmentFor('change_linen')).toBe('housekeeping');
    expect(departmentFor('extra_towel')).toBe('housekeeping');
    expect(departmentFor('extra_bed')).toBe('housekeeping');
    expect(departmentFor('room_service')).toBe('fbs');
  });
});
