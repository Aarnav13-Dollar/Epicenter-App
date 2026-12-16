-- Stage 16 Agent F (item 12): the daily reminder job and the counsellor's weekly
-- digest. Rules only, never AI. Everything is computed for a run date passed in
-- (p_today), so a fixture date gives a known result, and reminder_log makes each
-- reminder fire once: running the same day again adds nothing.
--
-- Rules (dates are school dates, Asia/Kolkata):
--   task_due_7    student task, not started or in progress, due in 2 to 7 days.
--   task_due_1    the same, due today or tomorrow.
--   task_overdue  the same, past due by 1 to 30 days (older backlog is not
--                 replayed when the job is first switched on).
--   task_stalled  pending review for 3+ days, the same threshold as
--                 apps/web/lib/stalled-tasks.ts. Goes to the counsellor, who is
--                 the one holding it up, and also opens a stalled_task_alerts
--                 row (rules wording) if none is open.
--   app_missing_reqs  an application still 'preparing' with requirements
--                 awaiting the student or needing revision. At most weekly.
-- Students get each reminder in-app and one summary email per run; settings
-- (in_app_reminders, email_reminders) are checked here, in SQL.

create table public.reminder_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('task_due_7', 'task_due_1', 'task_overdue', 'task_stalled', 'app_missing_reqs', 'weekly_digest', 'reports_ready')),
  ref_id uuid not null,
  anchor date not null,
  run_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref_id, anchor)
);
alter table public.reminder_log enable row level security;
create policy rl_select on public.reminder_log for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Who may run the job: an administrator or the head (manual runs, tests), the
-- database owner (pg_cron), or the cron-token wrapper below.
create or replace function epicenter_private.assert_automation_caller() returns void
  language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    if session_user not in ('postgres', 'supabase_admin') and current_setting('epicenter.cron_ok', true) is distinct from 'on' then
      raise exception 'not allowed';
    end if;
  elsif not (public.is_admin() or public.is_head()) then
    raise exception 'not allowed';
  end if;
end;
$$;

create or replace function epicenter_private.fmt_date(d date) returns text
  language sql immutable set search_path = '' as $$ select to_char(d, 'FMDD Mon YYYY') $$;

create or replace function public.run_reminders(p_today date, p_only uuid[] default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare r record; n_rem integer := 0; n_notif integer := 0; n_mail integer := 0;
  lines jsonb := '{}'::jsonb; u record; fname text; title text; body text; href text; line text;
begin
  perform epicenter_private.assert_automation_caller();
  if p_today is null then raise exception 'run date needed'; end if;

  for r in
    with cand as (
      select t.student_id as uid,
        case when t.due_date - p_today >= 2 then 'task_due_7' when t.due_date - p_today >= 0 then 'task_due_1' else 'task_overdue' end as kind,
        t.id as ref, t.due_date as anchor, t.title as label, t.due_date as due, t.student_id as sid, null::text as extra
      from public.tasks t join public.users su on su.id = t.student_id and su.role = 'student'
      where t.assignee = 'student' and t.status in ('not_started', 'in_progress') and t.due_date is not null
        and t.due_date - p_today between -30 and 7 and (p_only is null or t.student_id = any (p_only))
      union all
      select sp.assigned_counsellor_id, 'task_stalled', t.id, (t.pending_review_at at time zone 'Asia/Kolkata')::date, t.title,
        (t.pending_review_at at time zone 'Asia/Kolkata')::date, t.student_id, coalesce(su.full_name, su.email)
      from public.tasks t join public.student_profiles sp on sp.user_id = t.student_id join public.users su on su.id = t.student_id
      where t.status = 'pending_review' and t.pending_review_at is not null and sp.assigned_counsellor_id is not null
        and (t.pending_review_at at time zone 'Asia/Kolkata')::date <= p_today - 3 and (p_only is null or t.student_id = any (p_only))
      union all
      select a.student_id, 'app_missing_reqs', a.id, date_trunc('week', p_today::timestamp)::date, coalesce(se.university_name, 'An application'),
        se.deadline, a.student_id,
        (select count(*) from public.application_requirements q where q.application_id = a.id and q.status in ('awaiting_student', 'needs_revision'))::text
      from public.applications a join public.users su on su.id = a.student_id and su.role = 'student'
        left join public.shortlist_entries se on se.id = a.shortlist_entry_id
      where a.status = 'preparing' and (p_only is null or a.student_id = any (p_only))
        and exists (select 1 from public.application_requirements q where q.application_id = a.id and q.status in ('awaiting_student', 'needs_revision'))
    ), ins as (
      insert into public.reminder_log (user_id, kind, ref_id, anchor, run_date)
      select uid, kind, ref, anchor, p_today from cand
      on conflict (user_id, kind, ref_id, anchor) do nothing
      returning user_id, kind, ref_id
    )
    select c.* from ins join cand c on c.uid = ins.user_id and c.kind = ins.kind and c.ref = ins.ref_id
    order by c.uid, c.due nulls last, c.label
  loop
    n_rem := n_rem + 1;
    if r.kind = 'task_due_7' then
      title := 'Due in ' || (r.due - p_today) || ' days: ' || r.label; body := 'Due ' || epicenter_private.fmt_date(r.due) || '.';
      href := '/student/roadmap#task-' || r.ref; line := 'Due ' || epicenter_private.fmt_date(r.due) || ': ' || r.label;
    elsif r.kind = 'task_due_1' then
      title := case when r.due = p_today then 'Due today: ' else 'Due tomorrow: ' end || r.label; body := 'Due ' || epicenter_private.fmt_date(r.due) || '.';
      href := '/student/roadmap#task-' || r.ref; line := title;
    elsif r.kind = 'task_overdue' then
      title := 'Overdue: ' || r.label; body := 'This was due on ' || epicenter_private.fmt_date(r.due) || '. Mark it done, or ask your counsellor for a new date.';
      href := '/student/roadmap#task-' || r.ref; line := 'Overdue since ' || epicenter_private.fmt_date(r.due) || ': ' || r.label;
    elsif r.kind = 'task_stalled' then
      title := 'Waiting for your review: ' || r.label;
      body := r.extra || ' marked this done on ' || epicenter_private.fmt_date(r.due) || ', ' || (p_today - r.due) || ' days ago.';
      href := '/counsellor/students/' || r.sid || '/roadmap'; line := null;
      -- The same fact on the counsellor's existing stalled-task surface, rules-worded.
      if not exists (select 1 from public.stalled_task_alerts a where a.task_id = r.ref and a.dismissed_at is null) then
        insert into public.stalled_task_alerts (task_id, summary)
        values (r.ref, 'Awaiting your review for ' || (p_today - r.due) || ' days: ' || r.label || '.');
      end if;
    else
      title := r.label || ': ' || r.extra || case when r.extra = '1' then ' requirement' else ' requirements' end || ' still to do';
      body := case when r.due is not null then 'Deadline ' || epicenter_private.fmt_date(r.due) || '.' else null end;
      href := '/student/application'; line := title || coalesce(' (deadline ' || epicenter_private.fmt_date(r.due) || ')', '');
    end if;

    if epicenter_private.setting_on(r.uid, 'in_app_reminders') then
      insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
      values (r.uid, 'reminder_' || r.kind, left(title, 200), body, case when r.kind = 'task_stalled' then 'Review' else 'Open' end, href);
      n_notif := n_notif + 1;
    end if;
    if line is not null then
      lines := jsonb_set(lines, array[r.uid::text], coalesce(lines -> r.uid::text, '[]'::jsonb) || to_jsonb(line));
    end if;
  end loop;

  -- One email per student per run, listing only what is new in this run.
  for u in select key::uuid as uid, value as items from jsonb_each(lines) loop
    select split_part(coalesce(x.full_name, ''), ' ', 1) into fname from public.users x where x.id = u.uid;
    if epicenter_private.enqueue_email(u.uid, 'reminder',
      case when jsonb_array_length(u.items) = 1 then 'Reminder: ' || (u.items ->> 0) else 'You have ' || jsonb_array_length(u.items) || ' reminders on Epicenter' end,
      'Hello' || coalesce(' ' || nullif(fname, ''), '') || E',\n\nHere is what needs your attention:\n\n'
        || (select string_agg('- ' || i, E'\n') from jsonb_array_elements_text(u.items) i)
        || E'\n\nOpen Epicenter to see everything on your roadmap.',
      '/student/roadmap', 'reminders:' || u.uid || ':' || p_today || ':' || md5(u.items::text)) then
      n_mail := n_mail + 1;
    end if;
  end loop;
  return jsonb_build_object('reminders', n_rem, 'notifications', n_notif, 'emails', n_mail);
end;
$$;

-- The counsellor's weekly digest: counts over their caseload, as of p_today.
-- Once per counsellor per week (Monday-based). p_only limits it to named counsellors.
create or replace function public.run_weekly_digest(p_today date, p_only uuid[] default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare c record; wk date; n_overdue integer; n_week integer; n_review integer; n_stalled integer; n_apps integer;
  summary text; top text; n_sent integer := 0; n_mail integer := 0; ins integer;
begin
  perform epicenter_private.assert_automation_caller();
  if p_today is null then raise exception 'run date needed'; end if;
  wk := date_trunc('week', p_today::timestamp)::date;
  for c in select u.id, split_part(coalesce(u.full_name, ''), ' ', 1) as first from public.users u
    where u.role in ('counsellor', 'head_of_counselling') and (p_only is null or u.id = any (p_only))
      and exists (select 1 from public.student_profiles sp where sp.assigned_counsellor_id = u.id)
  loop
    insert into public.reminder_log (user_id, kind, ref_id, anchor, run_date) values (c.id, 'weekly_digest', c.id, wk, p_today)
    on conflict (user_id, kind, ref_id, anchor) do nothing;
    get diagnostics ins = row_count;
    if ins = 0 then continue; end if;
    select count(*) filter (where t.status in ('not_started', 'in_progress') and t.due_date < p_today),
           count(*) filter (where t.status in ('not_started', 'in_progress') and t.due_date between p_today and p_today + 6),
           count(*) filter (where t.status = 'pending_review'),
           count(*) filter (where t.status = 'pending_review' and (t.pending_review_at at time zone 'Asia/Kolkata')::date <= p_today - 3)
      into n_overdue, n_week, n_review, n_stalled
      from public.tasks t join public.student_profiles sp on sp.user_id = t.student_id
      where sp.assigned_counsellor_id = c.id and t.assignee = 'student';
    select count(*) into n_apps from public.applications a join public.student_profiles sp on sp.user_id = a.student_id
      where sp.assigned_counsellor_id = c.id and a.status = 'preparing'
        and exists (select 1 from public.application_requirements q where q.application_id = a.id and q.status in ('awaiting_student', 'needs_revision'));
    summary := n_overdue || ' overdue, ' || n_week || ' due this week, ' || n_review || ' awaiting your review'
      || case when n_stalled > 0 then ' (' || n_stalled || ' for 3+ days)' else '' end
      || ', ' || n_apps || case when n_apps = 1 then ' application' else ' applications' end || ' missing requirements.';
    select string_agg('- ' || coalesce(su.full_name, su.email) || ': ' || t.title || ' (due ' || epicenter_private.fmt_date(t.due_date) || ')', E'\n' order by t.due_date, t.title)
      into top from (select t.* from public.tasks t join public.student_profiles sp on sp.user_id = t.student_id
        where sp.assigned_counsellor_id = c.id and t.assignee = 'student' and t.status in ('not_started', 'in_progress') and t.due_date < p_today
        order by t.due_date, t.title limit 5) t join public.users su on su.id = t.student_id;
    insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
    values (c.id, 'weekly_digest', 'Your week, from ' || epicenter_private.fmt_date(wk), summary, 'Open dashboard', '/counsellor/dashboard');
    n_sent := n_sent + 1;
    if epicenter_private.enqueue_email(c.id, 'digest', 'Your weekly caseload digest, ' || epicenter_private.fmt_date(wk),
      'Hello' || coalesce(' ' || nullif(c.first, ''), '') || E',\n\nYour caseload this week: ' || summary
        || coalesce(E'\n\nOldest overdue tasks:\n' || top, '') || E'\n\nOpen your dashboard for the full picture.',
      '/counsellor/dashboard', 'digest:' || c.id || ':' || wk) then
      n_mail := n_mail + 1;
    end if;
  end loop;
  return jsonb_build_object('digests', n_sent, 'emails', n_mail);
end;
$$;

revoke execute on all functions in schema epicenter_private from public, anon, authenticated;
revoke execute on function public.run_reminders(date, uuid[]), public.run_weekly_digest(date, uuid[]) from public, anon;
grant execute on function public.run_reminders(date, uuid[]), public.run_weekly_digest(date, uuid[]) to authenticated;
