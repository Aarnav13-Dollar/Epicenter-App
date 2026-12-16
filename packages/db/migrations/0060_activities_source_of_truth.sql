-- Stage 16 B (items 4, 5): student_activities becomes the source of truth for
-- activities, and confirmed roadmap work lands on the profile.
--
-- Who may write what:
--   * A student adds, edits and removes their own entries (source student or
--     onboarding). An entry made from a confirmed task (source task) is the
--     counsellor's: the student may only hide or show it.
--   * Their counsellor (or the head) may add (source counsellor), edit and remove
--     any entry, but never hides or un-hides one: that is the student's choice.
--   * A task entry can only exist while its task is complete, i.e. after the
--     counsellor's confirm. RLS checks the task at insert; a trigger removes the
--     entry the moment the task leaves complete (whoever moves it), and deleting
--     the task removes it through the foreign key.
-- Events (task_completed, task_unconfirmed, activity_*) are recorded in app code
-- after each write; these triggers only keep the data honest, they re-score nothing.

-- One kind of row per source: a task entry always names its task, and only it does.
alter table public.student_activities
  add constraint activity_task_source check ((source = 'task') = (source_task_id is not null));

-- Deleting a task takes its profile entry with it (was: set null, an orphan).
alter table public.student_activities drop constraint student_activities_source_task_id_fkey;
alter table public.student_activities
  add constraint student_activities_source_task_id_fkey foreign key (source_task_id) references public.tasks (id) on delete cascade;

drop policy sa_insert on public.student_activities;
drop policy sa_delete on public.student_activities;
create policy sa_insert on public.student_activities for insert to authenticated
  with check (
    (student_id = (select auth.uid()) and (select public.my_role()) = 'student' and source in ('student', 'onboarding') and not hidden_by_student)
    or ((student_id in (select public.my_caseload_ids()) or (select public.is_head())) and not hidden_by_student and (
      source = 'counsellor'
      or (source = 'task' and exists (select 1 from public.tasks t where t.id = source_task_id and t.student_id = student_activities.student_id and t.status = 'complete'))
    ))
  );
create policy sa_delete on public.student_activities for delete to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student' and source <> 'task') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));

-- Column rules RLS can't express. sa_update (0051) still decides whose rows.
create or replace function public.student_activities_guard() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if; -- service role / migrations
  if new.student_id <> old.student_id or new.source <> old.source
     or new.source_task_id is distinct from old.source_task_id or new.created_by is distinct from old.created_by then
    raise exception 'This entry''s owner and origin can''t change.' using errcode = '42501';
  end if;
  if (select public.my_role()) = 'student' then
    if old.source = 'task' and (new.kind, new.title, new.role, new.organisation, new.start_date, new.end_date, new.hours_per_week, new.description, new.duration_text, new.evidence_document_id, new.academic_year_id)
        is distinct from (old.kind, old.title, old.role, old.organisation, old.start_date, old.end_date, old.hours_per_week, old.description, old.duration_text, old.evidence_document_id, old.academic_year_id) then
      raise exception 'Your counsellor edits entries from confirmed work. You can hide it.' using errcode = '42501';
    end if;
  elsif new.hidden_by_student <> old.hidden_by_student then
    raise exception 'Only the student can hide or show an entry.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger student_activities_guard before update on public.student_activities
  for each row execute function public.student_activities_guard();

-- A task that leaves complete (reopen, send back, any direct update) takes its
-- entry off the profile. Definer, so it works whoever moved the task.
create or replace function public.task_left_complete() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.student_activities where source_task_id = new.id;
  return null;
end;
$$;
revoke execute on function public.task_left_complete() from public, anon, authenticated;
create trigger tasks_left_complete after update of status on public.tasks
  for each row when (old.status = 'complete' and new.status is distinct from 'complete')
  execute function public.task_left_complete();

-- What the family view shows as activities, from the table instead of the
-- frozen JSON. Same gate as family_view(); hidden entries never leave.
-- Separate from family_view() so no other branch's redefinition of it is undone.
create or replace function public.family_activities(target uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select case when public.parent_can_view(target) or ((select auth.uid()) = target and public.my_role() = 'student') then
    coalesce((select jsonb_agg(jsonb_build_object(
        'activity', a.title, 'role', a.role,
        'duration', coalesce(a.duration_text, case when a.hours_per_week is not null then trim(to_char(a.hours_per_week, 'FM990.9')) || ' hrs/week' end))
      order by a.start_date desc nulls last, a.created_at)
      from public.student_activities a where a.student_id = target and not a.hidden_by_student), '[]'::jsonb)
  end;
$$;
revoke execute on function public.family_activities(uuid) from public, anon;
grant execute on function public.family_activities(uuid) to authenticated;
