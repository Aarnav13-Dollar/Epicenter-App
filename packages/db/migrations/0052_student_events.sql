-- Stage 16: the shared event pipeline. Every feature that changes what we know
-- about a student records one row here (through recordStudentEvent() in
-- apps/web/lib/student-events.ts, never its own trigger). The app then
-- re-scores the profile, Compass inputs and university matches, deterministically.
-- type is free text in a fixed shape so new features add types without a migration;
-- the list of known types lives in the TypeScript helper.
create table public.student_events (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type ~ '^[a-z][a-z0-9_]{1,48}$'),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 8192),
  academic_year_id uuid references public.academic_years (id) on delete set null,
  actor_id uuid references public.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.student_events (student_id, created_at desc);
create index on public.student_events (type, created_at desc);
create index on public.student_events (actor_id);
create index on public.student_events (academic_year_id);
create trigger student_events_year before insert on public.student_events for each row execute function public.default_academic_year();
alter table public.student_events enable row level security;
-- Append-only. Whoever may act on the student may record an event, as themselves.
create policy sev_insert on public.student_events for insert to authenticated
  with check (actor_id = (select auth.uid()) and (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()) or (select public.is_admin())));
create policy sev_select on public.student_events for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()) or (select public.is_admin()));

-- The latest deterministic scores, written by the recompute hook through the
-- acting user's own RLS-scoped connection.
create table public.student_scores (
  student_id uuid primary key references public.users (id) on delete cascade,
  completeness smallint check (completeness between 0 and 100),
  gaps jsonb not null default '[]'::jsonb,
  compass_inputs_hash text,
  compass_inputs_changed_at timestamptz,
  matches jsonb not null default '[]'::jsonb,
  last_event_id bigint,
  computed_at timestamptz not null default now()
);
alter table public.student_scores enable row level security;
create policy ss_select on public.student_scores for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ss_insert on public.student_scores for insert to authenticated
  with check (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ss_update on public.student_scores for update to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
