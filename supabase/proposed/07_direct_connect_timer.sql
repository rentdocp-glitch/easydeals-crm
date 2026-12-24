-- Direct Connect: runs the WhatsApp worker once a minute. Run after 06 and after the dc-wa function is deployed.
-- Before running, save the same long random text in two places:
--   1. Supabase > Edge Functions > Secrets:  DC_CRON_KEY
--   2. Supabase > Integrations > Vault:      a secret named dc_cron_key
create extension if not exists pg_cron;
create extension if not exists pg_net;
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
