-- Stage 16, item 7: one student record for life, one enrolment per school year.
-- academic_years is school-wide; student_enrolments holds the student's grade,
-- section and counsellor for each year. Exactly one year is current.
create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (label ~ '^20[0-9]{2}-[0-9]{2}$'),
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint academic_year_dates check (end_date > start_date)
);
create unique index academic_years_one_current on public.academic_years (is_current) where is_current;
alter table public.academic_years enable row level security;
-- Every signed-in user may read the calendar of years (labels and dates only).
create policy ay_select on public.academic_years for select to authenticated using (true);
-- Writes go through start_new_academic_year() (0052), which checks the role itself.

create table public.student_enrolments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  grade smallint not null check (grade between 9 and 12),
  section text check (length(section) <= 40),
  counsellor_id uuid references public.users (id) on delete set null,
  status text not null default 'active' check (status in ('active', 'promoted', 'graduated', 'left')),
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_id)
);
create index on public.student_enrolments (academic_year_id, grade);
create index on public.student_enrolments (counsellor_id);
alter table public.student_enrolments enable row level security;
create policy se_select on public.student_enrolments for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()) or (select public.is_admin()));
-- Section is the only thing staff edit by hand; the rest follows the profile (triggers below) and the rollover.
create policy se_update on public.student_enrolments for update to authenticated
  using (student_id in (select public.my_caseload_ids()) or (select public.is_head()) or (select public.is_admin()))
  with check (student_id in (select public.my_caseload_ids()) or (select public.is_head()) or (select public.is_admin()));

create or replace function public.current_academic_year_id() returns uuid
  language sql stable security definer set search_path = '' as $$
  select y.id from public.academic_years y where y.is_current limit 1;
$$;
revoke execute on function public.current_academic_year_id() from public, anon;
grant execute on function public.current_academic_year_id() to authenticated;

-- Keep the current enrolment in step with the profile, so no existing code path
-- (onboarding, edit profile, reassignment) has to know enrolments exist.
create or replace function public.sync_current_enrolment() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare yr uuid := public.current_academic_year_id();
begin
  if yr is null or new.grade is null then return new; end if;
  insert into public.student_enrolments (student_id, academic_year_id, grade, counsellor_id)
  values (new.user_id, yr, new.grade, new.assigned_counsellor_id)
  on conflict (student_id, academic_year_id) do update
    set grade = excluded.grade, counsellor_id = excluded.counsellor_id
    where public.student_enrolments.status = 'active';
  return new;
end;
$$;
create trigger student_profile_enrolment
  after insert or update of grade, assigned_counsellor_id on public.student_profiles
  for each row execute function public.sync_current_enrolment();

-- Backfill: the Indus year that is running now, and every existing student in it.
insert into public.academic_years (label, start_date, end_date, is_current)
values ('2026-27', '2026-08-01', '2027-06-30', true)
on conflict (label) do nothing;
insert into public.student_enrolments (student_id, academic_year_id, grade, counsellor_id)
select sp.user_id, public.current_academic_year_id(), sp.grade, sp.assigned_counsellor_id
from public.student_profiles sp where sp.grade is not null
on conflict (student_id, academic_year_id) do nothing;
