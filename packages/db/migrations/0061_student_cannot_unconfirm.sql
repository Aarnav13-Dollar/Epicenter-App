-- Stage 16 B: a student could move their own confirmed task out of complete
-- (tasks_update_student only checked the NEW row). That would un-confirm the
-- counsellor's work and, since 0060, take it off the profile. Only the
-- counsellor reopens a confirmed task now; the student can't update it at all.
drop policy tasks_update_student on public.tasks;
create policy tasks_update_student on public.tasks for update to authenticated
  using (student_id = (select auth.uid()) and status <> 'complete')
  with check (student_id = (select auth.uid()) and status <> 'complete' and confirmed_by is null);
