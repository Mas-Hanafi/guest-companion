import { beforeEach, describe, expect, it } from 'vitest';
import { DuplicateOpenRequestError } from '../src/server/repo';
import { InMemoryRepo } from '../src/server/repo.memory';
import type { Room } from '../src/lib/types';

const ROOM: Room = { id: 'room-1', number: '101', qrToken: 'tok-aaaaaaaaaaaaaaaaaaaaaa' };
const ROOM2: Room = { id: 'room-2', number: '102', qrToken: 'tok-bbbbbbbbbbbbbbbbbbbbbb' };
const T0 = '2026-11-25T03:00:00.000Z';
const plus = (min: number) => new Date(new Date(T0).getTime() + min * 60_000).toISOString();

let repo: InMemoryRepo;

const base = { type: 'clean_room', department: 'housekeeping', quantity: null, note: null } as const;

beforeEach(() => {
  repo = new InMemoryRepo([ROOM, ROOM2]);
});

describe('InMemoryRepo', () => {
  it('insertRequest then getRequest round-trips with room number and sent status', async () => {
    const row = await repo.insertRequest(ROOM.id, { ...base, note: 'tolong' }, T0);
    const got = await repo.getRequest(row.id);
    expect(got).toMatchObject({
      roomId: ROOM.id,
      roomNumber: '101',
      type: 'clean_room',
      department: 'housekeeping',
      note: 'tolong',
      status: 'sent',
      createdAt: T0,
      acceptedAt: null,
      remindedAt: null,
      tgMessageId: null,
    });
  });

  it('insertRequest rejects a second open request of the same type for the same room', async () => {
    await repo.insertRequest(ROOM.id, base, T0);
    await expect(repo.insertRequest(ROOM.id, base, plus(1))).rejects.toBeInstanceOf(DuplicateOpenRequestError);
    // jenis lain atau kamar lain tetap boleh
    await expect(repo.insertRequest(ROOM.id, { ...base, type: 'extra_bed' }, plus(1))).resolves.toBeDefined();
    await expect(repo.insertRequest(ROOM2.id, base, plus(1))).resolves.toBeDefined();
  });

  it('a done or failed request frees the slot for the same type', async () => {
    const a = await repo.insertRequest(ROOM.id, base, T0);
    await repo.markFailed(a.id);
    const b = await repo.insertRequest(ROOM.id, base, plus(1));
    await repo.transition(b.id, 'sent', 'accepted', 'S', plus(2));
    await repo.transition(b.id, 'accepted', 'done', 'S', plus(3));
    await expect(repo.insertRequest(ROOM.id, base, plus(4))).resolves.toBeDefined();
  });

  it('listRooms returns every room sorted by number', async () => {
    const r = new InMemoryRepo([ROOM2, ROOM]);
    expect((await r.listRooms()).map((x) => x.number)).toEqual(['101', '102']);
  });

  it('getRequest returns null for unknown id', async () => {
    expect(await repo.getRequest('nope')).toBeNull();
  });

  it('findRoomByToken returns the room, and null for unknown token', async () => {
    expect(await repo.findRoomByToken(ROOM.qrToken)).toEqual(ROOM);
    expect(await repo.findRoomByToken('unknown-token-xxxxxxxxxxxxx')).toBeNull();
  });

  it('listRequestsSince returns only that room, from the given time', async () => {
    const a = await repo.insertRequest(ROOM.id, base, plus(0));
    await repo.insertRequest(ROOM.id, { ...base, type: 'extra_bed' }, plus(-120));
    await repo.insertRequest(ROOM2.id, base, plus(0));
    const rows = await repo.listRequestsSince(ROOM.id, plus(-60));
    expect(rows.map((r) => r.id)).toEqual([a.id]);
  });

  it('setTelegramMessage and markFailed update the row', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    await repo.setTelegramMessage(r.id, '-1001', 42);
    expect(await repo.getRequest(r.id)).toMatchObject({ tgChatId: '-1001', tgMessageId: 42 });
    await repo.markFailed(r.id);
    expect((await repo.getRequest(r.id))?.status).toBe('failed');
  });

  it('transition succeeds from the expected status and records who and when', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    const accepted = await repo.transition(r.id, 'sent', 'accepted', 'Sari', plus(4));
    expect(accepted).toMatchObject({ status: 'accepted', acceptedBy: 'Sari', acceptedAt: plus(4) });
    const done = await repo.transition(r.id, 'accepted', 'done', 'Budi', plus(20));
    expect(done).toMatchObject({ status: 'done', doneBy: 'Budi', doneAt: plus(20) });
  });

  it('transition returns null when status differs and leaves the row untouched', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    expect(await repo.transition(r.id, 'accepted', 'done', 'X', plus(1))).toBeNull();
    expect((await repo.getRequest(r.id))?.status).toBe('sent');
    expect(await repo.transition('missing', 'sent', 'accepted', 'X', plus(1))).toBeNull();
  });

  it('two concurrent transitions from sent: exactly one wins', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    const results = await Promise.all([
      repo.transition(r.id, 'sent', 'accepted', 'Sari', plus(1)),
      repo.transition(r.id, 'sent', 'accepted', 'Budi', plus(1)),
    ]);
    expect(results.filter((x) => x !== null)).toHaveLength(1);
    expect((await repo.getRequest(r.id))?.acceptedBy).toBe(results.find((x) => x)?.acceptedBy);
  });

  it('markReminded is true once, then false', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    expect(await repo.markReminded(r.id, plus(11))).toBe(true);
    expect(await repo.markReminded(r.id, plus(12))).toBe(false);
    expect((await repo.getRequest(r.id))?.remindedAt).toBe(plus(11));
  });

  it('two parallel markReminded calls: exactly one gets true', async () => {
    const r = await repo.insertRequest(ROOM.id, base, T0);
    const results = await Promise.all([repo.markReminded(r.id, plus(11)), repo.markReminded(r.id, plus(11))]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('listDueReminders excludes accepted, failed, already reminded, and too-new', async () => {
    const due = await repo.insertRequest(ROOM.id, base, plus(-20));
    const accepted = await repo.insertRequest(ROOM.id, { ...base, type: 'extra_bed' }, plus(-20));
    await repo.transition(accepted.id, 'sent', 'accepted', 'S', plus(-15));
    const failed = await repo.insertRequest(ROOM.id, { ...base, type: 'change_linen' }, plus(-20));
    await repo.markFailed(failed.id);
    const reminded = await repo.insertRequest(ROOM2.id, base, plus(-20));
    await repo.markReminded(reminded.id, plus(-5));
    await repo.insertRequest(ROOM2.id, { ...base, type: 'extra_bed' }, plus(-2)); // terlalu baru
    const rows = await repo.listDueReminders(plus(-10));
    expect(rows.map((r) => r.id)).toEqual([due.id]);
  });

  it('listForAdmin filters by department and status and sorts newest first', async () => {
    const a = await repo.insertRequest(ROOM.id, base, plus(-30));
    const b = await repo.insertRequest(ROOM.id, { type: 'room_service', department: 'fbs', quantity: null, note: 'x' }, plus(-20));
    const c = await repo.insertRequest(ROOM2.id, { ...base, type: 'extra_bed' }, plus(-10));
    await repo.transition(c.id, 'sent', 'accepted', 'S', plus(-9));
    await repo.insertRequest(ROOM2.id, base, plus(-100000)); // sangat lama

    const all = await repo.listForAdmin({ sinceIso: plus(-60) });
    expect(all.map((r) => r.id)).toEqual([c.id, b.id, a.id]);
    expect((await repo.listForAdmin({ sinceIso: plus(-60), department: 'fbs' })).map((r) => r.id)).toEqual([b.id]);
    expect((await repo.listForAdmin({ sinceIso: plus(-60), status: 'accepted' })).map((r) => r.id)).toEqual([c.id]);
  });

  it('listCreatedBetween is inclusive start, exclusive end', async () => {
    const a = await repo.insertRequest(ROOM.id, base, plus(0));
    const b = await repo.insertRequest(ROOM.id, { ...base, type: 'extra_bed' }, plus(60));
    await repo.insertRequest(ROOM.id, { ...base, type: 'change_linen' }, plus(120));
    const rows = await repo.listCreatedBetween(plus(0), plus(120));
    expect(rows.map((r) => r.id).sort()).toEqual([a.id, b.id].sort());
  });
});

describe('InMemoryRepo.expireStale', () => {
  it('closes only open rows created at or before the cutoff and returns the count', async () => {
    const repo2 = new InMemoryRepo([ROOM, ROOM2]);
    const oldSent = await repo2.insertRequest(ROOM.id, base, plus(-600));
    const oldAccepted = await repo2.insertRequest(ROOM.id, { ...base, type: 'extra_bed' }, plus(-600));
    await repo2.transition(oldAccepted.id, 'sent', 'accepted', 'S', plus(-590));
    const oldDone = await repo2.insertRequest(ROOM2.id, base, plus(-600));
    await repo2.transition(oldDone.id, 'sent', 'accepted', 'S', plus(-590));
    await repo2.transition(oldDone.id, 'accepted', 'done', 'S', plus(-580));
    const fresh = await repo2.insertRequest(ROOM2.id, { ...base, type: 'extra_bed' }, plus(-5));
    expect(await repo2.expireStale(plus(-300))).toBe(2);
    expect((await repo2.getRequest(oldSent.id))?.status).toBe('expired');
    expect((await repo2.getRequest(oldAccepted.id))?.status).toBe('expired');
    expect((await repo2.getRequest(oldDone.id))?.status).toBe('done');
    expect((await repo2.getRequest(fresh.id))?.status).toBe('sent');
    expect(await repo2.expireStale(plus(-300))).toBe(0);
  });

  it('frees the slot so the same type can be requested again', async () => {
    const repo2 = new InMemoryRepo([ROOM]);
    await repo2.insertRequest(ROOM.id, base, plus(-600));
    await repo2.expireStale(plus(-300));
    await expect(repo2.insertRequest(ROOM.id, base, plus(0))).resolves.toBeDefined();
  });
});
