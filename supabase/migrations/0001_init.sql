-- Guest Companion: skema awal.
-- RLS aktif di semua tabel TANPA kebijakan apa pun: browser (anon/authenticated) tidak bisa
-- membaca atau menulis. Seluruh akses lewat server memakai service_role (melewati RLS).

create type public.request_type as enum ('clean_room', 'change_linen', 'extra_towel', 'extra_bed', 'room_service');
create type public.department as enum ('housekeeping', 'fbs');
create type public.request_status as enum ('sent', 'accepted', 'done', 'failed', 'expired');

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  qr_token text not null unique,
  created_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  type public.request_type not null,
  department public.department not null,
  quantity int check (quantity between 1 and 5),
  note text check (char_length(note) <= 200),
  status public.request_status not null default 'sent',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by text,
  done_at timestamptz,
  done_by text,
  reminded_at timestamptz,
  tg_chat_id text,
  tg_message_id bigint
);

create table public.app_settings (
  key text primary key,
  value text not null
);

create index requests_status_created_idx on public.requests (status, created_at);
create index requests_room_created_idx on public.requests (room_id, created_at);
create index requests_created_idx on public.requests (created_at desc);

-- Satu permintaan terbuka per kamar + jenis: menutup balapan pada pemeriksaan batas laju di aplikasi.
create unique index requests_one_open_per_room_type
  on public.requests (room_id, type)
  where status in ('sent', 'accepted');

alter table public.rooms enable row level security;
alter table public.requests enable row level security;
alter table public.app_settings enable row level security;
