-- Stage 16, item 7: year-scoped data. Milestones, tasks, achievements and school
-- reports gain academic_year_id. Grades and activities get their own year-scoped
-- tables (until now grades lived only as predictions on the profile and
-- activities as a JSON list). Nothing is deleted when a student moves up: past
-- years stay readable under the same RLS as today.

alter table public.roadmap_milestones add column academic_year_id uuid references public.academic_years (id) on delete set null;
alter table public.tasks add column academic_year_id uuid references public.academic_years (id) on delete set null;
alter table public.achievements add column academic_year_id uuid references public.academic_years (id) on delete set null;
alter table public.student_reports add column academic_year_id uuid references public.academic_years (id) on delete set null;
create index on public.roadmap_milestones (student_id, academic_year_id);
create index on public.tasks (student_id, academic_year_id);
create index on public.achievements (student_id, academic_year_id);
create index on public.student_reports (academic_year_id);

-- Grades: one row per subject, level and term in a school year. source records
-- where it came from. LMS rows are written by the sync only (service role) and
-- can't be changed by any signed-in user; they win over every other source.
create table public.student_grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  subject text not null check (length(subject) between 1 and 80),
  level text check (level in ('HL', 'SL', 'Core', 'Other')),
  term text not null default 'Final' check (length(term) between 1 and 40),
  grade text not null check (length(grade) between 1 and 12),
  source text not null default 'manual' check (source in ('manual', 'transcript', 'lms')),
  source_document_id uuid,
  ai_used boolean not null default false,
  created_by uuid references public.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index student_grades_one_per_term on public.student_grades (student_id, coalesce(academic_year_id, '00000000-0000-0000-0000-000000000000'), lower(subject), coalesce(level, ''), lower(term), source);
create index on public.student_grades (created_by);
alter table public.student_grades enable row level security;
create policy sg_select on public.student_grades for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sg_insert on public.student_grades for insert to authenticated
  with check (source <> 'lms' and ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head())));
create policy sg_update on public.student_grades for update to authenticated
  using (source <> 'lms' and ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head())))
  with check (source <> 'lms' and ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head())));
create policy sg_delete on public.student_grades for delete to authenticated
  using (source <> 'lms' and ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head())));

-- Activities: the structured, year-scoped successor to student_profiles.extracurriculars.
-- source 'task' rows are made when a confirmed roadmap task becomes a profile entry (item 5).
create table public.student_activities (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  kind text not null default 'activity' check (kind in ('activity', 'research', 'service', 'work', 'leadership', 'competition', 'course', 'creative', 'sport', 'other')),
  title text not null check (length(title) between 2 and 160),
  role text check (length(role) <= 120),
  organisation text check (length(organisation) <= 160),
  start_date date, end_date date,
  hours_per_week numeric(4,1) check (hours_per_week is null or (hours_per_week >= 0 and hours_per_week <= 80)),
  description text check (length(description) <= 1500),
  duration_text text check (length(duration_text) <= 40),
  evidence_document_id uuid,
  source text not null default 'student' check (source in ('student', 'counsellor', 'task', 'import', 'onboarding')),
  source_task_id uuid references public.tasks (id) on delete set null,
  hidden_by_student boolean not null default false,
  created_by uuid references public.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_dates check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index student_activities_one_per_task on public.student_activities (source_task_id) where source_task_id is not null;
create index on public.student_activities (student_id, academic_year_id);
create index on public.student_activities (created_by);
alter table public.student_activities enable row level security;
create policy sa_select on public.student_activities for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sa_insert on public.student_activities for insert to authenticated
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sa_update on public.student_activities for update to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sa_delete on public.student_activities for delete to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
create trigger student_grades_touch before update on public.student_grades for each row execute function public.touch_updated_at();
create trigger student_activities_touch before update on public.student_activities for each row execute function public.touch_updated_at();

-- New rows land in the current year unless the writer names one. No app code has to change.
create or replace function public.default_academic_year() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.academic_year_id is null then new.academic_year_id := public.current_academic_year_id(); end if;
  return new;
end;
$$;
create trigger roadmap_milestones_year before insert on public.roadmap_milestones for each row execute function public.default_academic_year();
create trigger tasks_year before insert on public.tasks for each row execute function public.default_academic_year();
create trigger achievements_year before insert on public.achievements for each row execute function public.default_academic_year();
create trigger student_grades_year before insert on public.student_grades for each row execute function public.default_academic_year();
create trigger student_activities_year before insert on public.student_activities for each row execute function public.default_academic_year();
-- A school report already names its year as text; match it when that year exists.
create or replace function public.report_academic_year() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.academic_year_id is null then
    select y.id into new.academic_year_id from public.academic_years y where y.label = new.academic_year;
  end if;
  return new;
end;
$$;
create trigger student_reports_year before insert on public.student_reports for each row execute function public.report_academic_year();

-- Backfill. Everything that exists today belongs to the current year.
update public.roadmap_milestones set academic_year_id = public.current_academic_year_id() where academic_year_id is null;
update public.tasks set academic_year_id = public.current_academic_year_id() where academic_year_id is null;
update public.achievements set academic_year_id = public.current_academic_year_id() where academic_year_id is null;
update public.student_reports r set academic_year_id = y.id from public.academic_years y where y.label = r.academic_year and r.academic_year_id is null;
-- Profile JSON activities ({activity, role, duration}) become rows. The JSON stays
-- in place (read-only from now on) until item 4 moves every reader over.
insert into public.student_activities (student_id, academic_year_id, title, role, duration_text, source, created_by)
select sp.user_id, public.current_academic_year_id(), left(trim(e ->> 'activity'), 160), nullif(left(trim(e ->> 'role'), 120), ''), nullif(left(trim(e ->> 'duration'), 40), ''), 'onboarding', null
from public.student_profiles sp, jsonb_array_elements(sp.extracurriculars) e
where jsonb_typeof(e) = 'object' and length(trim(coalesce(e ->> 'activity', ''))) >= 2;
