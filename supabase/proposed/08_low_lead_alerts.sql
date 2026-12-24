-- Low enquiry alerts, Direct Connect properties only (read only). Adds one function, changes no table.
-- Service months run from details.service_start. Half way (from day 15): fewer than 7 enquiries.
-- Month end (shown for 10 days): fewer than 15, and then no report goes to the owner.
-- Admin gets all properties. Others get only properties whose owner lead is theirs (fe_id) or that are assigned to them.
-- Undo: drop function if exists public.low_lead_alerts();
create or replace function public.low_lead_alerts()
returns table(property_id text, project text, bhk text, locality text, kind text, from_d date, to_d date, n bigint, target int)
language sql stable security definer set search_path to 'public' as $$
  with d as (select (now() at time zone 'Asia/Kolkata')::date as t),
  p as (
    select pr.*, case when pr.details->>'service_start' ~ '^\d{4}-\d{2}-\d{2}' then left(pr.details->>'service_start',10)::date end as s
    from properties pr
    where auth.uid() is not null and pr.plan = 'Direct Connect' and pr.status !~* '^(sold|under offer|not available|on hold|rented)'
      and (ed_is_admin() or auth.uid() = any(pr.assignees)
           or exists (select 1 from leads l where l.id::text = pr.owner_lead_id and l.fe_id = auth.uid()))
  ),
  m as (select p.*, d.t, (extract(year from age(d.t, p.s))*12 + extract(month from age(d.t, p.s)))::int as k from p, d where p.s <= d.t),
  c as (select m.*, (m.s + make_interval(months => m.k))::date as cur from m),
  w as (
    select c.*, 'half'::text as kind, c.cur as f, c.t as e, 7 as target from c where c.t - c.cur >= 14 and (c.service_till is null or c.service_till >= c.t)
    union all
    select c.*, 'month', (c.s + make_interval(months => c.k - 1))::date, c.cur - 1, 15 from c where c.k >= 1 and c.t - c.cur < 10 and (c.service_till is null or c.service_till + 10 >= c.t)
  ),
  r as (
    select w.id, w.project, w.bhk, w.locality, w.kind, w.f, w.e, w.target,
      (select count(distinct coalesce(nullif(right(regexp_replace(coalesce(b.buyer_phone,''),'\D','','g'),10),''), '#'||b.id::text))
       from buyer_leads b where b.property_id = w.id and b.lead_date between w.f and w.e and coalesce(b.remarks,'') !~* '^matched buyer') as n
    from w
  )
  select r.id, r.project, r.bhk, r.locality, r.kind, r.f, r.e, r.n, r.target from r where r.n < r.target order by r.n, r.id
$$;
revoke all on function public.low_lead_alerts() from public, anon;
grant execute on function public.low_lead_alerts() to authenticated;
