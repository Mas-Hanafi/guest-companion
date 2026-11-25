-- Pengingat 10 menit: pg_cron memanggil rute Next.js (/api/cron/reminders) tiap menit lewat pg_net.
-- Cron gratis Vercel terlalu jarang untuk ini, jadi penjadwalnya ada di database.
--
-- Setelah deploy, isi dua hal (lihat README, bagian "Pengingat"):
--   insert into public.app_settings (key, value) values ('app_url', 'https://aplikasi-anda.vercel.app')
--     on conflict (key) do update set value = excluded.value;
--   select vault.create_secret('<nilai CRON_SECRET yang sama dengan di Vercel>', 'cron_secret');
-- Selama keduanya belum diisi, fungsi ini tidak melakukan apa pun.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.call_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_url text;
  secret text;
begin
  select value into base_url from public.app_settings where key = 'app_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';

  if base_url is null or base_url = '' or secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(base_url, '/') || '/api/cron/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000
  );
end;
$$;

-- Hanya penjadwal (superuser) yang boleh memanggilnya; bukan anon atau pengguna login.
revoke all on function public.call_reminders() from public, anon, authenticated;

select cron.schedule('guest-reminders', '* * * * *', $$select public.call_reminders()$$);
