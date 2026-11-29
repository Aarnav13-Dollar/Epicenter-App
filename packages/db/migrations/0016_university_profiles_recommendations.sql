-- Stage 12 item 1: university profiles + recommendation engine cache.
-- Additive only. PO-approved scope addition (docs/DECISIONS_LOG.md).

create table public.university_profiles (
  university_id uuid primary key references public.universities (id) on delete cascade,
  city text,
  setting text check (setting in ('urban', 'suburban', 'rural')),
  school_type text check (school_type in ('public', 'private')),
  enrolment integer,
  acceptance_rate numeric,
  tuition_international numeric,
  tuition_currency text,
  qs_rank integer,
  qs_rank_tied boolean not null default false,
  student_faculty_ratio text,
  class_size_note text,
  application_system text,
  deadlines text,
  degrees_offered text[] not null default '{}',
  flagship_courses text[] not null default '{}',
  courses text[] not null default '{}',
  scholarships jsonb not null default '[]',
  typical_ib_requirement text,
  typical_ib_points smallint,
  internships_industry text,
  nearest_major_city text,
  nearest_major_city_distance text,
  campus_tour_url text,
  website text,
  -- { field: { url, year, note } }. A fact with no entry here must be null.
  sources jsonb not null default '{}'
);
comment on table public.university_profiles is
  'Sourced university facts. Never AI-generated; unverified fields stay null.';
alter table public.university_profiles enable row level security;
create policy up_select on public.university_profiles for select to authenticated using (true);

-- One cached run per student per audience. A counsellor run may be influenced
-- by PRIVATE notes, so the audience split is enforced here in RLS: students
-- can never read a counsellor row, and staff can never write a student row.
create table public.recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  audience text not null check (audience in ('student', 'counsellor')),
  context_hash text not null,
  basis jsonb not null default '{}',
  results jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (student_id, audience)
);
alter table public.recommendation_runs enable row level security;

create policy rr_student_select on public.recommendation_runs for select to authenticated
  using (audience = 'student' and student_id = auth.uid());
create policy rr_student_insert on public.recommendation_runs for insert to authenticated
  with check (audience = 'student' and student_id = auth.uid());
create policy rr_student_update on public.recommendation_runs for update to authenticated
  using (audience = 'student' and student_id = auth.uid())
  with check (audience = 'student' and student_id = auth.uid());

create policy rr_staff_select on public.recommendation_runs for select to authenticated
  using (public.counsels_student(student_id) or public.is_head());
create policy rr_staff_insert on public.recommendation_runs for insert to authenticated
  with check (audience = 'counsellor' and (public.counsels_student(student_id) or public.is_head()));
create policy rr_staff_update on public.recommendation_runs for update to authenticated
  using (audience = 'counsellor' and (public.counsels_student(student_id) or public.is_head()))
  with check (audience = 'counsellor' and (public.counsels_student(student_id) or public.is_head()));
