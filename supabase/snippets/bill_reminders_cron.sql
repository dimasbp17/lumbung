-- Lumbung: schedule the daily bill reminders (Phase 4).
--
-- Not a migration: it holds your project URL and CRON_SECRET, so run it by
-- hand in the SQL Editor after deploying the bill-reminders edge function.
-- Requires the pg_cron and pg_net extensions (Database → Extensions).
--
-- Replace <project-ref> and <cron-secret> (the same value as the function's
-- CRON_SECRET secret). Runs at 00:00 UTC = 07:00 WIB.

select cron.schedule(
  'lumbung-bill-reminders',
  '0 0 * * *',
  $$
  select net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/bill-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <cron-secret>'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- To change it later: select cron.unschedule('lumbung-bill-reminders'); then run the above again.
-- To test right away, run only the inner "select net.http_post(...)" statement.
