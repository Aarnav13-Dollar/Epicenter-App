-- Stage 17, Phase 2: a scholarship's deadline can be added to the student's
-- roadmap. Students can't insert tasks under RLS (tasks_insert is staff only),
-- so this narrow function does exactly one thing: put ONE verified scholarship's
-- deadline on ONE student's roadmap, as a not-started student task.
--   - Caller: the student themself, their counsellor, or the head.
--   - Only scholarships that exist in the verified dataset and have a deadline.
--   - Idempotent: plan_key 'scholarship:<id>' is unique per student.
--   - Tick-then-confirm is untouched: the task starts not_started; only a
--     counsellor can confirm it complete.
-- (Uses 0091, unused in the Phase 0 range.)

create or replace function public.add_scholarship_deadline(p_student uuid, p_scholarship uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  ms uuid;
  task uuid;
begin
  if not (p_student = (select auth.uid()) and (select public.my_role()) = 'student')
     and not public.counsels_student(p_student) and not public.is_head() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select sc.id, sc.name, sc.provider, sc.deadline, sc.source_url into s from public.scholarships sc where sc.id = p_scholarship;
  if s.id is null then raise exception 'scholarship not found' using errcode = 'P0002'; end if;
  if s.deadline is null then raise exception 'this scholarship has no fixed deadline on record' using errcode = '22023'; end if;

  select m.id into ms from public.roadmap_milestones m where m.student_id = p_student and m.title = 'Scholarships' order by m.id limit 1;
  if ms is null then
    insert into public.roadmap_milestones (student_id, title, template_source) values (p_student, 'Scholarships', 'scholarships') returning id into ms;
  end if;

  insert into public.tasks (student_id, milestone_id, title, description, category, assignee, status, due_date, link_url, plan_key)
  values (p_student, ms, left('Apply: ' || s.name, 160), left(s.provider || '. Check the official page for eligibility and what to submit.', 2000),
          'documents_admin', 'student', 'not_started', s.deadline,
          case when s.source_url ~ '^https://' then s.source_url else null end, 'scholarship:' || s.id::text)
  on conflict (student_id, plan_key) where plan_key is not null do nothing
  returning id into task;
  if task is null then
    select t.id into task from public.tasks t where t.student_id = p_student and t.plan_key = 'scholarship:' || s.id::text;
  end if;
  return task;
end $$;

revoke execute on function public.add_scholarship_deadline(uuid, uuid) from public, anon;
grant execute on function public.add_scholarship_deadline(uuid, uuid) to authenticated;
