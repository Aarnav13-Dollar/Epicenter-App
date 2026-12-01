-- Stage 15 A7: achievements and awards. No parent policy: family_view() decides.
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  title text not null check (length(title) between 2 and 160),
  level text not null check (level in ('school', 'national', 'international')),
  achieved_on date, description text check (length(description) <= 600),
  evidence_path text, created_at timestamptz not null default now(),
  constraint achievement_own_evidence check (evidence_path is null or split_part(evidence_path, '/', 1) = student_id::text)
);
create index on public.achievements (student_id, achieved_on desc);
alter table public.achievements enable row level security;
create policy ach_select on public.achievements for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ach_insert on public.achievements for insert to authenticated
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ach_update on public.achievements for update to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ach_delete on public.achievements for delete to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
