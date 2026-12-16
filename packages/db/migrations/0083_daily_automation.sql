-- Stage 16 Agent F (item 12): one daily run and its two triggers.
--   run_daily_automation(p_today, p_only): reminders every day, the weekly
--     digest on Mondays, monthly report drafts on the 1st (for the month just
--     ended). Admin or head (tests pass p_only to touch only their fixtures).
--   automation_run_daily(p_token, p_today): the Vercel cron route's entry, with
--     no login: checks the cron token's hash and the on switch.
--   automation_scheduled(): what pg_cron calls, as the database owner, daily at
--     00:30 UTC (06:00 in India). Does nothing until an administrator calls
--     set_automation_enabled(true).
-- Both triggers are idempotent per day, so running both is harmless. pg_cron
-- only writes the outbox; the Vercel route also delivers it (no pg_net).

create or replace function public.run_daily_automation(p_today date, p_only uuid[] default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare out jsonb;
begin
  perform epicenter_private.assert_automation_caller();
  if p_today is null then raise exception 'run date needed'; end if;
  out := jsonb_build_object('date', p_today, 'reminders', public.run_reminders(p_today, p_only));
  if extract(isodow from p_today) = 1 then out := out || jsonb_build_object('digest', public.run_weekly_digest(p_today, p_only)); end if;
  if extract(day from p_today) = 1 then
    out := out || jsonb_build_object('reports', public.generate_monthly_reports((p_today - interval '1 month')::date, p_today, p_only));
  end if;
  return out;
end;
$$;

create or replace function public.automation_run_daily(p_token text, p_today date default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; d date := coalesce(p_today, today); out jsonb;
begin
  if not epicenter_private.cron_ok(p_token) then raise exception 'not allowed'; end if;
  -- A token holder may catch up a day or two, never invent a far date.
  if abs(d - today) > 2 then raise exception 'date out of range'; end if;
  if not (select c.enabled from epicenter_private.automation_config c) then return jsonb_build_object('skipped', 'automation is off'); end if;
  perform set_config('epicenter.cron_ok', 'on', true);
  out := public.run_daily_automation(d, null);
  perform set_config('epicenter.cron_ok', 'off', true);
  return out;
end;
$$;

create or replace function public.automation_scheduled() returns jsonb
  language plpgsql security definer set search_path = '' as $$
begin
  if not (select c.enabled from epicenter_private.automation_config c) then return jsonb_build_object('skipped', 'automation is off'); end if;
  return public.run_daily_automation((now() at time zone 'Asia/Kolkata')::date, null);
end;
$$;

revoke execute on function public.run_daily_automation(date, uuid[]), public.automation_run_daily(text, date), public.automation_scheduled() from public, anon, authenticated;
grant execute on function public.run_daily_automation(date, uuid[]) to authenticated;
grant execute on function public.automation_run_daily(text, date) to anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('epicenter-daily-automation', '30 0 * * *', 'select public.automation_scheduled()');
