-- Stage 16 Agent F (item 12): fixes after 0080–0083 were applied on dev.
-- 1. Parents keep exactly four pages (Stage 15). Sent monthly reports appear on
--    "Counsellor notes", so the parent notification and email link there.
-- 2. Supabase grants EXECUTE to anon directly, so "revoke from public" did not
--    close the administrator-only functions to anon (security advisor). Closed
--    here, and the cron-token entry is anon only (no signed-in caller needs it).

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
    values (p.parent_id, 'monthly_report', first || '''s monthly report for ' || mon, 'From ' || first || '''s counsellor.', 'Read it', '/parent/notes?child=' || rep.student_id || '#reports');
    perform epicenter_private.enqueue_email(p.parent_id, 'report', sname || ': monthly report for ' || mon, mail, '/parent/notes?child=' || rep.student_id || '#reports',
      'report:' || rep.id || ':' || p.parent_id || ':' || extract(epoch from now())::bigint);
  end loop;
  return jsonb_build_object('parents', n);
end;
$$;

revoke execute on function public.approve_monthly_report(uuid, text) from public, anon;
grant execute on function public.approve_monthly_report(uuid, text) to authenticated;

revoke execute on function public.set_automation_token(text), public.set_automation_enabled(boolean) from anon;
revoke execute on function public.automation_run_daily(text, date) from authenticated;
revoke execute on function public.automation_scheduled(), public.monthly_report_guard() from anon, authenticated;
