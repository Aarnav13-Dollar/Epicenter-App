-- Stage 14: RLS performance. Same rules, evaluated once per statement instead
-- of once per row. Every policy is rewritten mechanically from what is live:
--   auth.uid(), my_role(), is_head() and the other no-argument helpers become
--   (select …), which Postgres evaluates once;
--   counsels_student(x) becomes x in (select my_caseload_ids()), the same set;
--   can_access_application(x) and hidden_for_my_school(x) likewise.
-- The old helper functions stay: other functions and the storage policies use them.
create or replace function public.my_caseload_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select sp.user_id from public.student_profiles sp where sp.assigned_counsellor_id = auth.uid();
$$;
create or replace function public.my_application_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select a.id from public.applications a
  where a.student_id = auth.uid() or public.is_head()
     or a.student_id in (select sp.user_id from public.student_profiles sp where sp.assigned_counsellor_id = auth.uid());
$$;
create or replace function public.my_hidden_opportunity_ids() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select h.opportunity_id from public.opportunity_hides h where h.school_id = public.my_school();
$$;
revoke execute on function public.my_caseload_ids(), public.my_application_ids(), public.my_hidden_opportunity_ids() from public, anon;
grant execute on function public.my_caseload_ids(), public.my_application_ids(), public.my_hidden_opportunity_ids() to authenticated;

do $$
declare p record; q text; c text;
  function_free constant text := '(auth\.uid|(?:public\.)?(?:my_role|my_school|is_head|is_admin|is_counsellor|is_epicenter_admin|is_school_staff))\(\)';
begin
  for p in select * from pg_policies where schemaname = 'public' loop
    q := p.qual; c := p.with_check;
    for i in 1..2 loop
      declare s text := case i when 1 then q else c end;
      begin
        if s is not null then
          s := regexp_replace(s, '(?:public\.)?counsels_student\(([a-z_.]+)\)', '(\1 in (select public.my_caseload_ids()))', 'g');
          s := regexp_replace(s, '(?:public\.)?can_access_application\(([a-z_.]+)\)', '(\1 in (select public.my_application_ids()))', 'g');
          s := regexp_replace(s, '(?:public\.)?hidden_for_my_school\(([a-z_.]+)\)', '(\1 in (select public.my_hidden_opportunity_ids()))', 'g');
          if s !~* '\( *select (auth\.uid|(public\.)?my_role)' then s := regexp_replace(s, function_free, '(select \1())', 'g'); end if;
        end if;
        if i = 1 then q := s; else c := s; end if;
      end;
    end loop;
    if q is distinct from p.qual or c is distinct from p.with_check then
      execute format('alter policy %I on public.%I%s%s', p.policyname, p.tablename,
        case when q is null then '' else ' using (' || q || ')' end, case when c is null then '' else ' with check (' || c || ')' end);
    end if;
  end loop;
end $$;

create index if not exists counsellor_caseloads_reassigned_from_idx on public.counsellor_caseloads (reassigned_from);
create index if not exists risk_flags_dismissed_by_idx on public.risk_flags (dismissed_by);
create index if not exists stalled_task_alerts_dismissed_by_idx on public.stalled_task_alerts (dismissed_by);
create index if not exists ai_action_log_reviewed_by_idx on public.ai_action_log (reviewed_by);
create index if not exists alumni_profiles_claimed_by_idx on public.alumni_profiles (claimed_by);
create index if not exists buddy_requests_decided_by_idx on public.buddy_requests (decided_by);
create index if not exists tasks_status_due_idx on public.tasks (status, due_date);
create index if not exists calendar_events_counsellor_starts_idx on public.calendar_events (counsellor_id, starts_at);
create index if not exists calendar_events_student_starts_idx on public.calendar_events (student_id, starts_at);
create index if not exists notes_student_created_idx on public.notes (student_id, created_at desc);
