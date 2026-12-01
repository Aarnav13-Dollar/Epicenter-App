-- Stage 15 B9: school reports. Staff of the student's own team upload and read.
-- A student or parent reads one only when it has been shared explicitly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('student-reports', 'student-reports', false, 20971520, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']) on conflict (id) do nothing;
create table public.student_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  academic_year text not null check (academic_year ~ '^20[0-9]{2}-[0-9]{2}$'),
  kind text not null check (kind in ('recommendation', 'predicted_grades', 'final_transcript', 'grade10_transcript', 'other')),
  title text not null check (length(title) between 2 and 120), version smallint not null default 1,
  storage_path text not null unique, shared_with_student boolean not null default false, shared_with_family boolean not null default false,
  source text not null default 'upload' check (source in ('upload', 'lms')),
  uploaded_by uuid references public.users (id) on delete set null, uploaded_at timestamptz not null default now(),
  constraint report_path_is_the_students check (split_part(storage_path, '/', 1) = student_id::text),
  -- letters of recommendation are confidential
  constraint report_letters_never_shared check (kind <> 'recommendation' or not (shared_with_student or shared_with_family))
);
create index on public.student_reports (student_id, academic_year);
create index on public.student_reports (uploaded_by);
alter table public.student_reports enable row level security;
create policy sr_staff_select on public.student_reports for select to authenticated using (student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sr_student_select on public.student_reports for select to authenticated using (student_id = (select auth.uid()) and shared_with_student);
create policy sr_insert on public.student_reports for insert to authenticated with check ((student_id in (select public.my_caseload_ids()) or (select public.is_head())) and uploaded_by = (select auth.uid()));
create policy sr_update on public.student_reports for update to authenticated using (student_id in (select public.my_caseload_ids()) or (select public.is_head())) with check (student_id in (select public.my_caseload_ids()) or (select public.is_head()));
-- The server numbers versions; nothing but sharing can change afterwards.
create or replace function public.student_report_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext(new.student_id::text || new.academic_year || new.kind || lower(new.title)));
    select coalesce(max(r.version), 0) + 1 into new.version from public.student_reports r where r.student_id = new.student_id and r.academic_year = new.academic_year and r.kind = new.kind and lower(r.title) = lower(new.title);
    new.uploaded_at := now();
  elsif (new.student_id, new.academic_year, new.kind, new.title, new.version, new.storage_path, new.source, new.uploaded_at) is distinct from (old.student_id, old.academic_year, old.kind, old.title, old.version, old.storage_path, old.source, old.uploaded_at) then
    raise exception 'only sharing can change';
  end if;
  return new;
end;
$$;
create trigger student_report_guard before insert or update on public.student_reports for each row execute function public.student_report_guard();
create or replace function public.can_read_report(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.student_reports r where r.storage_path = path and (
    public.counsels_student(r.student_id) or public.is_head() or (r.student_id = auth.uid() and r.shared_with_student) or (r.shared_with_family and public.parent_can_view(r.student_id))));
$$;
revoke execute on function public.student_report_guard() from public, anon, authenticated;
revoke execute on function public.can_read_report(text) from public, anon;
grant execute on function public.can_read_report(text) to authenticated;
create policy student_reports_read on storage.objects for select to authenticated using (bucket_id = 'student-reports' and public.can_read_report(name));
create policy student_reports_write on storage.objects for insert to authenticated with check (bucket_id = 'student-reports' and (public.counsels_student(((storage.foldername(name))[1])::uuid) or public.is_head()));

create table public.integration_status (key text primary key, status text not null default 'not_connected' check (status in ('not_connected', 'connected')), updated_at timestamptz not null default now());
insert into public.integration_status (key) values ('lms');
alter table public.integration_status enable row level security;
create policy is_select on public.integration_status for select to authenticated using ((select public.is_school_staff()) or (select public.is_admin()));
