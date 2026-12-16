-- Stage 16 Agent F (item 12): the monthly report for the family, as a
-- counsellor-approved send.
--
-- * Facts are built only here, by monthly_report_facts(), from deterministic
--   data: roadmap progress, items confirmed complete in the month, items in
--   progress, upcoming dated student tasks, and notes the counsellor released
--   to the family (visibility = 'family'). Private notes, student-only
--   ('shared') notes, counsellor-assigned tasks, task descriptions, the plan,
--   shortlist and applications are never selected, so they cannot reach a report.
-- * Facts can't be written through the API: a direct insert must carry empty
--   facts (an older test path), and facts never change outside the generator.
-- * A report reaches parents only through approve_monthly_report(), which a
--   counsellor (or the head) calls on a draft. It sends to the student and to
--   each linked parent with consent to the current text, in-app and by email
--   (email settings respected). A direct status change still only releases to
--   the student, as before, and never to the family.
-- * OPEN (PO decision): consent text 2026-12-v1 says parents don't see the plan.
--   Roadmap progress is close to that. A new consent version is needed before
--   this is used with real families.

alter table public.monthly_reports
  add column source text not null default 'manual' check (source in ('manual', 'scheduled')),
  add column sent_to_family_at timestamptz,
  add column sent_parent_count integer;

create or replace function epicenter_private.monthly_report_facts(p_student uuid, p_month date, p_as_of date) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'month', to_char(p_month, 'FMMonth'),
    'monthStart', p_month,
    'asOf', p_as_of,
    'progress', (select jsonb_build_object('complete', count(*) filter (where t.status = 'complete'), 'total', count(*))
      from public.tasks t where t.student_id = p_student and t.assignee = 'student'),
    'done', coalesce((select jsonb_agg(x.title order by x.confirmed_at) from (select t.title, t.confirmed_at from public.tasks t
      where t.student_id = p_student and t.assignee = 'student' and t.status = 'complete'
        and t.confirmed_at >= p_month and t.confirmed_at < (p_month + interval '1 month') order by t.confirmed_at limit 8) x), '[]'),
    'inProgress', coalesce((select jsonb_agg(x.title order by x.title) from (select t.title from public.tasks t
      where t.student_id = p_student and t.assignee = 'student' and t.status in ('in_progress', 'pending_review') order by t.title limit 6) x), '[]'),
    'next', coalesce((select jsonb_agg(jsonb_build_object('title', x.title, 'date', x.due_date) order by x.due_date, x.title) from (select t.title, t.due_date from public.tasks t
      where t.student_id = p_student and t.assignee = 'student' and t.status <> 'complete'
        and t.due_date >= p_as_of and t.due_date <= p_as_of + 45 order by t.due_date, t.title limit 5) x), '[]'),
    -- Released to the family only. Never 'private', never 'shared' (student only).
    'notes', coalesce((select jsonb_agg(jsonb_build_object('date', (x.created_at at time zone 'Asia/Kolkata')::date, 'text', x.txt) order by x.created_at) from (
      select n.created_at, left(n.final_text, 500) as txt from public.notes n
      where n.student_id = p_student and n.visibility = 'family' and n.final_text is not null and btrim(n.final_text) <> ''
        and n.created_at >= p_month and n.created_at < (p_month + interval '1 month') order by n.created_at limit 5) x), '[]')
  );
$$;

-- The rules-written body. The counsellor edits it before approving.
create or replace function epicenter_private.monthly_report_body(f jsonb) returns text
  language sql immutable set search_path = '' as $$
  select left(concat_ws(E'\n\n',
    case when jsonb_array_length(f -> 'done') > 0
      then 'In ' || (f ->> 'month') || ', ' || jsonb_array_length(f -> 'done') || case when jsonb_array_length(f -> 'done') = 1 then ' roadmap item was' else ' roadmap items were' end
        || ' confirmed complete: ' || (select string_agg(v, ', ') from jsonb_array_elements_text(f -> 'done') v) || '.'
      else 'No roadmap items were confirmed complete in ' || (f ->> 'month') || '.' end
    || ' Roadmap progress: ' || (f -> 'progress' ->> 'complete') || ' of ' || (f -> 'progress' ->> 'total') || ' tasks complete.',
    case when jsonb_array_length(f -> 'inProgress') > 0 then 'In progress: ' || (select string_agg(v, ', ') from jsonb_array_elements_text(f -> 'inProgress') v) || '.' end,
    case when jsonb_array_length(f -> 'next') > 0 then 'Coming up: ' || (select string_agg((n ->> 'title') || ' (' || to_char((n ->> 'date')::date, 'FMDD Mon') || ')', ', ') from jsonb_array_elements(f -> 'next') n) || '.' end,
    case when jsonb_array_length(f -> 'notes') > 0 then 'Notes shared with the family this month:' || E'\n' || (select string_agg('- ' || (n ->> 'text'), E'\n') from jsonb_array_elements(f -> 'notes') n) end
  ), 3000);
$$;

create or replace function public.monthly_report_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  -- The generator and approval set these flags; jobs run with no user.
  if auth.uid() is null or current_setting('epicenter.report_facts', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    if new.facts is distinct from '{}'::jsonb or new.source <> 'manual' or new.sent_to_family_at is not null or new.sent_parent_count is not null then
      raise exception 'monthly reports are generated by generate_monthly_report';
    end if;
    return new;
  end if;
  if new.facts is distinct from old.facts or new.student_id is distinct from old.student_id or new.month is distinct from old.month or new.source is distinct from old.source then
    raise exception 'report facts come from the generator only';
  end if;
  if current_setting('epicenter.approving', true) = 'on' then return new; end if;
  if new.sent_to_family_at is distinct from old.sent_to_family_at and new.sent_to_family_at is not null or new.sent_parent_count is distinct from old.sent_parent_count and new.sent_parent_count is not null then
    raise exception 'approve the report to send it to the family';
  end if;
  -- Taking a report back to draft also takes it away from the family.
  if new.status = 'draft' and old.status = 'released' then new.sent_to_family_at := null; new.sent_parent_count := null; end if;
  return new;
end;
$$;
create trigger monthly_report_guard before insert or update on public.monthly_reports for each row execute function public.monthly_report_guard();

-- Builds (or rebuilds) one student's draft for a month. Counsellor of the
-- student, the head, or the scheduled job. A sent report is never rebuilt.
create or replace function public.generate_monthly_report(p_student uuid, p_month date default null, p_as_of date default null, p_overwrite boolean default true)
  returns uuid language plpgsql security definer set search_path = '' as $$
declare m date; asof date; f jsonb; ex record; rid uuid; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if auth.uid() is null then perform epicenter_private.assert_automation_caller();
  elsif not (public.counsels_student(p_student) or public.is_head() or public.is_admin()) then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.users u where u.id = p_student and u.role = 'student') then raise exception 'not a student'; end if;
  m := date_trunc('month', coalesce(p_month, today)::timestamp)::date;
  asof := coalesce(p_as_of, least((m + interval '1 month')::date, today));
  select r.id, r.status into ex from public.monthly_reports r where r.student_id = p_student and r.month = m;
  if ex.status = 'released' then raise exception 'already sent'; end if;
  if ex.id is not null and not p_overwrite then return ex.id; end if;
  f := epicenter_private.monthly_report_facts(p_student, m, asof);
  perform set_config('epicenter.report_facts', 'on', true);
  if ex.id is null then
    insert into public.monthly_reports (student_id, month, facts, body, ai_used, status, created_by, source)
    values (p_student, m, f, epicenter_private.monthly_report_body(f), false, 'draft', auth.uid(), case when auth.uid() is null or current_setting('epicenter.job', true) = 'on' then 'scheduled' else 'manual' end)
    returning id into rid;
  else
    update public.monthly_reports set facts = f, body = epicenter_private.monthly_report_body(f), ai_used = false where id = ex.id;
    rid := ex.id;
  end if;
  perform set_config('epicenter.report_facts', 'off', true);
  return rid;
end;
$$;

-- The 1st of the month: a draft for every student with a counsellor, for the
-- month just ended; existing drafts are left as the counsellor has them. Each
-- counsellor gets one in-app note that drafts are waiting in their queue.
create or replace function public.generate_monthly_reports(p_month date, p_as_of date default null, p_only uuid[] default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare m date; s record; made integer := 0; c record; existed boolean;
begin
  perform epicenter_private.assert_automation_caller();
  m := date_trunc('month', p_month::timestamp)::date;
  for s in select sp.user_id, sp.assigned_counsellor_id from public.student_profiles sp join public.users u on u.id = sp.user_id and u.role = 'student'
    where sp.assigned_counsellor_id is not null and (p_only is null or sp.user_id = any (p_only))
  loop
    existed := exists (select 1 from public.monthly_reports r where r.student_id = s.user_id and r.month = m);
    if existed then continue; end if;
    perform set_config('epicenter.job', 'on', true);
    perform public.generate_monthly_report(s.user_id, m, coalesce(p_as_of, (m + interval '1 month')::date), false);
    perform set_config('epicenter.job', 'off', true);
    made := made + 1;
  end loop;
  for c in select sp.assigned_counsellor_id as cid, count(*) as n from public.monthly_reports r join public.student_profiles sp on sp.user_id = r.student_id
    where r.month = m and r.status = 'draft' and sp.assigned_counsellor_id is not null and (p_only is null or r.student_id = any (p_only)) group by sp.assigned_counsellor_id
  loop
    insert into public.reminder_log (user_id, kind, ref_id, anchor, run_date) values (c.cid, 'reports_ready', c.cid, m, coalesce(p_as_of, m))
    on conflict (user_id, kind, ref_id, anchor) do nothing;
    if found then
      insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
      values (c.cid, 'reports_ready', c.n || case when c.n = 1 then ' monthly family report to review' else ' monthly family reports to review' end,
        'Drafts for ' || to_char(m, 'FMMonth YYYY') || '. Nothing is sent until you approve it.', 'Review', '/counsellor/reports/family');
    end if;
  end loop;
  return jsonb_build_object('drafts', made);
end;
$$;

-- The only way a report reaches a parent.
create or replace function public.approve_monthly_report(p_id uuid, p_body text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare rep public.monthly_reports; b text := btrim(coalesce(p_body, '')); sname text; first text; mon text; p record; n integer := 0;
  upcoming text; mail text; parents uuid[];
begin
  select * into rep from public.monthly_reports r where r.id = p_id for update;
  if rep.id is null or auth.uid() is null or not (public.counsels_student(rep.student_id) or public.is_head()) then raise exception 'not allowed'; end if;
  if rep.status <> 'draft' then raise exception 'already sent'; end if;
  if length(b) not between 1 and 3000 then raise exception 'body must be 1 to 3000 characters'; end if;
  select coalesce(u.full_name, 'Your child'), split_part(coalesce(u.full_name, 'your child'), ' ', 1) into sname, first from public.users u where u.id = rep.student_id;
  mon := to_char(rep.month, 'FMMonth YYYY');
  -- Parents who are linked and agree to the consent text in force today.
  parents := array(select l.parent_id from public.parent_links l join public.users u on u.id = l.parent_id and u.role = 'parent'
    where l.student_id = rep.student_id and exists (select 1 from public.parent_consents c join public.consent_texts t on t.version = c.version and t.active
      where c.parent_id = l.parent_id and c.student_id = rep.student_id and c.withdrawn_at is null));
  n := coalesce(array_length(parents, 1), 0);

  perform set_config('epicenter.approving', 'on', true);
  update public.monthly_reports set body = b, status = 'released', released_by = auth.uid(), released_at = now(), sent_to_family_at = now(), sent_parent_count = n where id = rep.id;
  perform set_config('epicenter.approving', 'off', true);

  select string_agg('- ' || epicenter_private.fmt_date((x ->> 'date')::date) || ': ' || (x ->> 'title'), E'\n') into upcoming from jsonb_array_elements(coalesce(rep.facts -> 'next', '[]')) x where x ->> 'date' is not null;
  mail := b || coalesce(E'\n\nComing up:\n' || upcoming, '');

  insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
  values (rep.student_id, 'monthly_report', 'Your monthly report for ' || mon || ' is ready', null, 'Read it', '/student/builder#reports');
  perform epicenter_private.enqueue_email(rep.student_id, 'report', 'Your monthly report for ' || mon, mail, '/student/builder#reports',
    'report:' || rep.id || ':' || rep.student_id || ':' || extract(epoch from now())::bigint);
  for p in select unnest(parents) as parent_id loop
    insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
    values (p.parent_id, 'monthly_report', first || '''s monthly report for ' || mon, 'From ' || first || '''s counsellor.', 'Read it', '/parent/reports?child=' || rep.student_id);
    perform epicenter_private.enqueue_email(p.parent_id, 'report', sname || ': monthly report for ' || mon, mail, '/parent/reports?child=' || rep.student_id,
      'report:' || rep.id || ':' || p.parent_id || ':' || extract(epoch from now())::bigint);
  end loop;
  return jsonb_build_object('parents', n);
end;
$$;

-- What a parent (with current consent) or the student sees: sent reports only.
create or replace function public.family_monthly_reports(target uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select case when public.parent_can_view(target) or (auth.uid() = target and public.my_role() = 'student') then
    coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'month', r.month, 'body', r.body, 'ai_used', r.ai_used, 'next', coalesce(r.facts -> 'next', '[]'), 'sent_at', r.sent_to_family_at) order by r.month desc)
      from (select * from public.monthly_reports r where r.student_id = target and r.status = 'released' and r.sent_to_family_at is not null order by r.month desc limit 12) r), '[]')
  end;
$$;

revoke execute on all functions in schema epicenter_private from public, anon, authenticated;
revoke execute on function public.monthly_report_guard() from public, anon, authenticated;
revoke execute on function public.generate_monthly_report(uuid, date, date, boolean), public.generate_monthly_reports(date, date, uuid[]),
  public.approve_monthly_report(uuid, text), public.family_monthly_reports(uuid) from public, anon;
grant execute on function public.generate_monthly_report(uuid, date, date, boolean), public.generate_monthly_reports(date, date, uuid[]),
  public.approve_monthly_report(uuid, text), public.family_monthly_reports(uuid) to authenticated;
