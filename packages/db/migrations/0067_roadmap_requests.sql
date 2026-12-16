-- Stage 16 Agent C (item 8): a student asks for a personalised roadmap.
-- The student writes only the request (their goal). The draft is built on the counsellor's
-- side, in roadmap_drafts (staff only, 0038), and nothing reaches tasks until a counsellor
-- approves it. A student has no insert policy on tasks or roadmap_drafts, so this path
-- cannot write a task for them. One waiting request per student.
create table public.roadmap_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  goal text not null check (length(btrim(goal)) between 4 and 300),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'declined')),
  draft_id uuid references public.roadmap_drafts (id) on delete set null,
  task_count integer,
  created_at timestamptz not null default now(),
  decided_by uuid references public.users (id) on delete set null,
  decided_at timestamptz
);
create unique index roadmap_requests_one_waiting on public.roadmap_requests (student_id) where status = 'waiting';
create index on public.roadmap_requests (student_id, created_at desc);
create index on public.roadmap_requests (draft_id);
create index on public.roadmap_requests (decided_by);
alter table public.roadmap_requests enable row level security;
create policy rr_select on public.roadmap_requests for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy rr_insert on public.roadmap_requests for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.my_role()) = 'student' and status = 'waiting'
    and draft_id is null and decided_by is null and decided_at is null and task_count is null);
create policy rr_update on public.roadmap_requests for update to authenticated
  using (student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check (student_id in (select public.my_caseload_ids()) or (select public.is_head()));

alter table public.roadmap_drafts add column request_id uuid references public.roadmap_requests (id) on delete set null;
create index on public.roadmap_drafts (request_id) where request_id is not null;
