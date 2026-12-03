-- Easy Deals LMS – Activity foundation (DEVELOPMENT ONLY)
-- DO NOT run on production until founder approves.
-- This file is additive and safe: it creates tables/views only if missing.

create table if not exists public.lead_status_log (
  id          bigserial primary key,
  lead_id     bigint not null,
  old_status  text,
  new_status  text,
  by_id       uuid default auth.uid(),
  at          timestamptz default now()
);
create index if not exists lead_status_log_lead_idx on public.lead_status_log (lead_id, at desc);
alter table public.lead_status_log enable row level security;

drop policy if exists read_own_or_admin on public.lead_status_log;
create policy read_own_or_admin on public.lead_status_log
  for select to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_status_log.lead_id));

create or replace function public.ed_log_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.lead_status_log (lead_id, old_status, new_status)
    values (new.id, old.status, new.status);
  end if;
  return new;
end $$;

drop trigger if exists z_log_status on public.leads;
create trigger z_log_status
  after update of status on public.leads
  for each row execute function public.ed_log_status();

alter table public.leads
  add column if not exists last_activity_at timestamptz;

alter table public.buyer_leads
  add column if not exists last_activity_at timestamptz;

create or replace function public.ed_touch_activity(kind text, rid bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if kind = 'owner' then
    update public.leads set last_activity_at = now() where id = rid;
  elsif kind = 'buyer' then
    update public.buyer_leads set last_activity_at = now() where id = rid;
  end if;
end $$;

revoke all on function public.ed_touch_activity(text, bigint) from public, anon;
grant execute on function public.ed_touch_activity(text, bigint) to authenticated;

-- ROLLBACK notes: drop trigger/function if needed; keep tables (they hold history).
