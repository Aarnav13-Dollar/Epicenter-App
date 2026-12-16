-- Stage 16 Agent A, item 2: the student's Documents tab.
-- A document is a titled slot in one category; every upload to it is a new,
-- immutable version. Readers: the student, their counsellor and the head;
-- parents only categories the counsellor has released for that student.
-- A recommendation letter uploaded by staff is confidential: never visible to
-- the student or a parent (the Stage 15 rule for student_reports, kept here).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-documents', 'student-documents', false, 15728640,
  array['application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create table public.student_documents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  category text not null check (category in ('transcripts', 'certificates', 'test_scores', 'recommendations', 'id_documents', 'other')),
  title text not null check (length(title) between 1 and 120),
  current_version int not null default 0,
  confidential boolean not null default false,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  created_by uuid references public.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_documents_confidential_letters check (not confidential or category = 'recommendations')
);
create index on public.student_documents (student_id, category);
create index on public.student_documents (created_by);
create index on public.student_documents (academic_year_id);

create table public.student_document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.student_documents (id) on delete cascade,
  version int not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes int not null check (size_bytes between 1 and 15728640),
  original_name text check (length(original_name) <= 200),
  uploaded_by uuid references public.users (id) on delete set null default auth.uid(),
  uploaded_at timestamptz not null default now(),
  unique (document_id, version)
);
create index on public.student_document_versions (uploaded_by);

-- Per-student, per-category release to the family. Letters are never released.
create table public.student_document_releases (
  student_id uuid not null references public.users (id) on delete cascade,
  category text not null check (category in ('transcripts', 'certificates', 'test_scores', 'id_documents', 'other')),
  released_by uuid references public.users (id) on delete set null default auth.uid(),
  released_at timestamptz not null default now(),
  primary key (student_id, category)
);
create index on public.student_document_releases (released_by);

-- Which version of a document each staff member last opened ("New" badge).
create table public.student_document_views (
  document_id uuid not null references public.student_documents (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade default auth.uid(),
  seen_version int not null,
  seen_at timestamptz not null default now(),
  primary key (document_id, user_id)
);
create index on public.student_document_views (user_id);

create or replace function public.parent_released(target uuid, cat text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select public.parent_can_view(target)
    and exists (select 1 from public.student_document_releases r where r.student_id = target and r.category = cat);
$$;
revoke execute on function public.parent_released(uuid, text) from public, anon;
grant execute on function public.parent_released(uuid, text) to authenticated;

alter table public.student_documents enable row level security;
create policy sd_staff_select on public.student_documents for select to authenticated
  using (student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sd_student_select on public.student_documents for select to authenticated
  using (student_id = (select auth.uid()) and not confidential);
create policy sd_parent_select on public.student_documents for select to authenticated
  using (not confidential and category <> 'recommendations' and public.parent_released(student_id, category));
create policy sd_insert on public.student_documents for insert to authenticated
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy sd_update on public.student_documents for update to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student' and not confidential) or student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student' and not confidential) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));

alter table public.student_document_versions enable row level security;
-- Readable exactly when the document is (its own RLS applies inside the subquery).
create policy sdv_select on public.student_document_versions for select to authenticated
  using (exists (select 1 from public.student_documents d where d.id = document_id));
create policy sdv_insert on public.student_document_versions for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and exists (select 1 from public.student_documents d where d.id = document_id and (
    (d.student_id = (select auth.uid()) and (select public.my_role()) = 'student' and not d.confidential)
    or d.student_id in (select public.my_caseload_ids()) or (select public.is_head()))));

alter table public.student_document_releases enable row level security;
create policy sdr_select on public.student_document_releases for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()) or public.parent_can_view(student_id));
create policy sdr_insert on public.student_document_releases for insert to authenticated
  with check (released_by = (select auth.uid()) and (student_id in (select public.my_caseload_ids()) or (select public.is_head())));
create policy sdr_delete on public.student_document_releases for delete to authenticated
  using (student_id in (select public.my_caseload_ids()) or (select public.is_head()));

alter table public.student_document_views enable row level security;
create policy sdw_select on public.student_document_views for select to authenticated
  using (user_id = (select auth.uid()));
create policy sdw_insert on public.student_document_views for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.student_documents d where d.id = document_id));
create policy sdw_update on public.student_document_views for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Guards. Category, owner and confidentiality are fixed at creation; only the
-- title may change by hand. current_version follows the newest version row.
create or replace function public.student_document_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.confidential := (new.category = 'recommendations' and coalesce(public.my_role(), '') <> 'student');
    new.current_version := 0;
    new.created_by := auth.uid();
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  if (new.student_id, new.category, new.confidential, new.created_by, new.created_at, new.academic_year_id)
     is distinct from (old.student_id, old.category, old.confidential, old.created_by, old.created_at, old.academic_year_id) then
    raise exception 'only the title of a document can change';
  end if;
  if new.current_version is distinct from old.current_version
     and new.current_version is distinct from (select max(v.version) from public.student_document_versions v where v.document_id = new.id) then
    raise exception 'current_version follows the newest upload';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger student_document_guard before insert or update on public.student_documents
  for each row execute function public.student_document_guard();
create trigger student_documents_year before insert on public.student_documents
  for each row execute function public.default_academic_year();

create or replace function public.student_document_version_number() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  select d.student_id into sid from public.student_documents d where d.id = new.document_id for update;
  if sid is null then raise exception 'no such document'; end if;
  if split_part(new.storage_path, '/', 1) <> sid::text or split_part(new.storage_path, '/', 2) <> new.document_id::text then
    raise exception 'the file must be stored under the student and document';
  end if;
  select coalesce(max(v.version), 0) + 1 into new.version from public.student_document_versions v where v.document_id = new.document_id;
  new.uploaded_by := auth.uid();
  new.uploaded_at := now();
  return new;
end;
$$;
create or replace function public.student_document_version_bump() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  update public.student_documents set current_version = new.version where id = new.document_id;
  return null;
end;
$$;
create trigger student_document_version_number before insert on public.student_document_versions
  for each row execute function public.student_document_version_number();
create trigger student_document_version_bump after insert on public.student_document_versions
  for each row execute function public.student_document_version_bump();
revoke execute on function public.student_document_guard(), public.student_document_version_number(), public.student_document_version_bump() from public, anon, authenticated;

-- Storage. Paths are <student_id>/<document_id>/<random>.<ext>.
create or replace function public.can_read_student_document(path text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.student_document_versions v join public.student_documents d on d.id = v.document_id
    where v.storage_path = path and (
      public.counsels_student(d.student_id) or public.is_head()
      or (d.student_id = auth.uid() and public.my_role() = 'student' and not d.confidential)
      or (not d.confidential and d.category <> 'recommendations' and public.parent_released(d.student_id, d.category))));
$$;
create or replace function public.can_upload_student_document(path text) returns boolean
  language plpgsql stable security definer set search_path = '' as $$
declare sid uuid;
begin
  if split_part(path, '/', 1) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  sid := split_part(path, '/', 1)::uuid;
  return (sid = auth.uid() and public.my_role() = 'student') or public.counsels_student(sid) or public.is_head();
end;
$$;
revoke execute on function public.can_read_student_document(text), public.can_upload_student_document(text) from public, anon;
grant execute on function public.can_read_student_document(text), public.can_upload_student_document(text) to authenticated;
create policy student_documents_read on storage.objects for select to authenticated
  using (bucket_id = 'student-documents' and public.can_read_student_document(name));
create policy student_documents_write on storage.objects for insert to authenticated
  with check (bucket_id = 'student-documents' and public.can_upload_student_document(name));
