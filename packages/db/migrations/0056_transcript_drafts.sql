-- Stage 16 Agent A, item 3: reading grades from a transcript.
-- A read is always a draft. The student or counsellor edits it and confirms;
-- only then are rows written to student_grades (source 'transcript').
-- The draft records how it was read ('text' = PDF text rules, 'ai' = Gemini,
-- 'none' = nothing could be read), so ai_used on the grades comes from the server.

create table public.student_transcript_drafts (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.student_documents (id) on delete cascade,
  version int not null,
  student_id uuid not null references public.users (id) on delete cascade,
  method text not null check (method in ('text', 'ai', 'none')),
  rows jsonb not null default '[]' check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 80),
  year_label text check (year_label ~ '^20[0-9]{2}-[0-9]{2}$'),
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'discarded')),
  created_by uuid references public.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  confirmed_by uuid references public.users (id) on delete set null,
  confirmed_at timestamptz
);
create index on public.student_transcript_drafts (document_id);
create index on public.student_transcript_drafts (student_id);
create index on public.student_transcript_drafts (created_by);
create index on public.student_transcript_drafts (confirmed_by);

create or replace function public.transcript_draft_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare d record;
begin
  select doc.student_id, doc.category into d from public.student_documents doc where doc.id = new.document_id;
  if d.student_id is null then raise exception 'no such document'; end if;
  if d.category <> 'transcripts' then raise exception 'grades are read from transcripts and report cards only'; end if;
  if tg_op = 'INSERT' then
    new.student_id := d.student_id;
    new.created_by := auth.uid();
    new.created_at := now();
    new.status := 'draft';
    new.confirmed_by := null;
    new.confirmed_at := null;
  elsif (new.document_id, new.version, new.student_id, new.method, new.created_by, new.created_at)
        is distinct from (old.document_id, old.version, old.student_id, old.method, old.created_by, old.created_at) then
    raise exception 'only the rows and status of a draft can change';
  elsif old.status <> 'draft' then
    raise exception 'this draft is closed';
  end if;
  return new;
end;
$$;
create trigger transcript_draft_guard before insert or update on public.student_transcript_drafts
  for each row execute function public.transcript_draft_guard();
revoke execute on function public.transcript_draft_guard() from public, anon, authenticated;

alter table public.student_transcript_drafts enable row level security;
create policy std_select on public.student_transcript_drafts for select to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy std_insert on public.student_transcript_drafts for insert to authenticated
  with check (exists (select 1 from public.student_documents d where d.id = document_id and (
    (d.student_id = (select auth.uid()) and (select public.my_role()) = 'student') or d.student_id in (select public.my_caseload_ids()) or (select public.is_head()))));
create policy std_update on public.student_transcript_drafts for update to authenticated
  using ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()))
  with check ((student_id = (select auth.uid()) and (select public.my_role()) = 'student') or student_id in (select public.my_caseload_ids()) or (select public.is_head()));

-- Grades read from a document point back at it.
alter table public.student_grades
  add constraint student_grades_source_document_fk foreign key (source_document_id) references public.student_documents (id) on delete set null;
create index if not exists student_grades_source_document_idx on public.student_grades (source_document_id);
