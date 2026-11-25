import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Department, RequestRow, RequestType, Room, Status } from '../lib/types';
import { DuplicateOpenRequestError, type AdminFilter, type NewRequestRecord, type Repo } from './repo';

type DbRequest = {
  id: string;
  room_id: string;
  type: RequestType;
  department: Department;
  quantity: number | null;
  note: string | null;
  status: Status;
  created_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  done_at: string | null;
  done_by: string | null;
  reminded_at: string | null;
  tg_chat_id: string | null;
  tg_message_id: number | null;
  rooms: { number: string } | { number: string }[] | null;
};

const SELECT = '*, rooms(number)';
const ADMIN_LIMIT = 500;

function roomNumber(rooms: DbRequest['rooms']): string {
  if (!rooms) return '?';
  return Array.isArray(rooms) ? (rooms[0]?.number ?? '?') : rooms.number;
}

function toRow(r: DbRequest): RequestRow {
  return {
    id: r.id,
    roomId: r.room_id,
    roomNumber: roomNumber(r.rooms),
    type: r.type,
    department: r.department,
    quantity: r.quantity,
    note: r.note,
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
    acceptedAt: r.accepted_at ? new Date(r.accepted_at).toISOString() : null,
    acceptedBy: r.accepted_by,
    doneAt: r.done_at ? new Date(r.done_at).toISOString() : null,
    doneBy: r.done_by,
    remindedAt: r.reminded_at ? new Date(r.reminded_at).toISOString() : null,
    tgChatId: r.tg_chat_id,
    tgMessageId: r.tg_message_id === null ? null : Number(r.tg_message_id),
  };
}

function fail(action: string, error: { message: string }): never {
  // Pesan database tidak memuat secret; tetap hanya sertakan nama aksi + pesan.
  throw new Error(`Supabase ${action} gagal: ${error.message}`);
}

/** Akses data lewat Supabase (service role, hanya di server). Diuji lewat uji asap di Task 15. */
export class SupabaseRepo implements Repo {
  private readonly db: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async findRoomByToken(token: string): Promise<Room | null> {
    const { data, error } = await this.db
      .from('rooms')
      .select('id, number, qr_token')
      .eq('qr_token', token)
      .maybeSingle();
    if (error) fail('findRoomByToken', error);
    return data ? { id: data.id, number: data.number, qrToken: data.qr_token } : null;
  }

  async listRooms(): Promise<Room[]> {
    const { data, error } = await this.db.from('rooms').select('id, number, qr_token').order('number');
    if (error) fail('listRooms', error);
    return (data ?? [])
      .map((r) => ({ id: r.id as string, number: r.number as string, qrToken: r.qr_token as string }))
      .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  }

  async listRequestsSince(roomId: string, sinceIso: string): Promise<RequestRow[]> {
    const { data, error } = await this.db.from('requests').select(SELECT).eq('room_id', roomId).gte('created_at', sinceIso);
    if (error) fail('listRequestsSince', error);
    return (data as DbRequest[]).map(toRow);
  }

  async insertRequest(roomId: string, input: NewRequestRecord, createdAtIso: string): Promise<RequestRow> {
    const { data, error } = await this.db
      .from('requests')
      .insert({
        room_id: roomId,
        type: input.type,
        department: input.department,
        quantity: input.quantity,
        note: input.note,
        created_at: createdAtIso,
      })
      .select(SELECT)
      .single();
    // 23505 = unique_violation: indeks parsial menjaga satu permintaan terbuka per kamar+jenis.
    if (error?.code === '23505') throw new DuplicateOpenRequestError();
    if (error) fail('insertRequest', error);
    return toRow(data as DbRequest);
  }

  async setTelegramMessage(id: string, chatId: string, messageId: number): Promise<void> {
    const { error } = await this.db.from('requests').update({ tg_chat_id: chatId, tg_message_id: messageId }).eq('id', id);
    if (error) fail('setTelegramMessage', error);
  }

  async markFailed(id: string): Promise<void> {
    const { error } = await this.db.from('requests').update({ status: 'failed' }).eq('id', id).eq('status', 'sent');
    if (error) fail('markFailed', error);
  }

  async transition(
    id: string,
    from: Status,
    to: 'accepted' | 'done',
    by: string,
    atIso: string,
  ): Promise<RequestRow | null> {
    const patch =
      to === 'accepted'
        ? { status: to, accepted_by: by, accepted_at: atIso }
        : { status: to, done_by: by, done_at: atIso };
    // UPDATE ... WHERE status = from: atomik di Postgres, hanya satu pemanggil yang menang.
    const { data, error } = await this.db.from('requests').update(patch).eq('id', id).eq('status', from).select(SELECT);
    if (error) fail('transition', error);
    const rows = data as DbRequest[];
    return rows.length > 0 ? toRow(rows[0]) : null;
  }

  async expireStale(olderThanIso: string): Promise<number> {
    const { data, error } = await this.db
      .from('requests')
      .update({ status: 'expired' })
      .in('status', ['sent', 'accepted'])
      .lte('created_at', olderThanIso)
      .select('id');
    if (error) fail('expireStale', error);
    return (data ?? []).length;
  }

  async getRequest(id: string): Promise<RequestRow | null> {
    const { data, error } = await this.db.from('requests').select(SELECT).eq('id', id).maybeSingle();
    if (error) fail('getRequest', error);
    return data ? toRow(data as DbRequest) : null;
  }

  async listDueReminders(olderThanIso: string): Promise<RequestRow[]> {
    const { data, error } = await this.db
      .from('requests')
      .select(SELECT)
      .eq('status', 'sent')
      .is('reminded_at', null)
      .lte('created_at', olderThanIso);
    if (error) fail('listDueReminders', error);
    return (data as DbRequest[]).map(toRow);
  }

  async markReminded(id: string, atIso: string): Promise<boolean> {
    const { data, error } = await this.db
      .from('requests')
      .update({ reminded_at: atIso })
      .eq('id', id)
      .is('reminded_at', null)
      .select('id');
    if (error) fail('markReminded', error);
    return (data ?? []).length > 0;
  }

  async listForAdmin(f: AdminFilter): Promise<RequestRow[]> {
    let q = this.db.from('requests').select(SELECT).gte('created_at', f.sinceIso);
    if (f.department) q = q.eq('department', f.department);
    if (f.status) q = q.eq('status', f.status);
    const { data, error } = await q.order('created_at', { ascending: false }).limit(ADMIN_LIMIT);
    if (error) fail('listForAdmin', error);
    return (data as DbRequest[]).map(toRow);
  }

  async listCreatedBetween(fromIso: string, toIso: string): Promise<RequestRow[]> {
    const { data, error } = await this.db
      .from('requests')
      .select(SELECT)
      .gte('created_at', fromIso)
      .lt('created_at', toIso);
    if (error) fail('listCreatedBetween', error);
    return (data as DbRequest[]).map(toRow);
  }
}
