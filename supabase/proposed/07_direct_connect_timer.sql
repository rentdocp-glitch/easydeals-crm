-- Direct Connect: runs the WhatsApp worker once a minute. Run after 06 and after the dc-wa function is deployed.
-- The timer's key is made here, stays in the Vault and is never shown to anyone.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'dc_cron_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'dc_cron_key', 'Direct Connect one-minute timer');
  end if;
end $$;
-- Only the dc-wa function may ask whether a key is right.
create or replace function public.dc_key_ok(k text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select decrypted_secret = k from vault.decrypted_secrets where name = 'dc_cron_key'), false) $$;
revoke all on function public.dc_key_ok(text) from public, anon, authenticated;
grant execute on function public.dc_key_ok(text) to service_role;
select cron.schedule('direct-connect', '* * * * *', $$
  select net.http_post(
    url := 'https://sfvpslsexobukgerkixi.supabase.co/functions/v1/dc-wa/tick',
    headers := jsonb_build_object('Content-Type','application/json','x-dc-key',(select decrypted_secret from vault.decrypted_secrets where name = 'dc_cron_key')),
    body := '{}'::jsonb, timeout_milliseconds := 50000)
  where (select enabled from public.dc_settings where id = 1);
$$);
-- keep only 3 days of the timer's own log (43,000 runs a month)
select cron.schedule('direct-connect-clean', '40 21 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '3 days' $$);
-- ROLLBACK: select cron.unschedule('direct-connect'); select cron.unschedule('direct-connect-clean');
