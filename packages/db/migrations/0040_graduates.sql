-- Stage 15 B10: Graduates Archive (shell). School staff only, within their school.
-- A brief can be attached only once the graduate's consent is on record.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('graduate-briefs', 'graduate-briefs', false, 20971520, array['application/pdf']) on conflict (id) do nothing;
create table public.graduates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  full_name text not null check (length(full_name) between 2 and 120), graduation_year smallint not null check (graduation_year between 2000 and 2100),
  university text, course text, intended_path text check (length(intended_path) <= 300),
  anonymise boolean not null default false,
  consent_given boolean not null default false, consent_on date, consent_note text check (length(consent_note) <= 300), consent_recorded_by uuid references public.users (id) on delete set null,
  brief_path text, brief_url text check (brief_url ~ '^https://'),
  created_by uuid references public.users (id) on delete set null, created_at timestamptz not null default now(),
  constraint graduate_consent_dated check (not consent_given or consent_on is not null),
  constraint graduate_brief_needs_consent check (consent_given or (brief_path is null and brief_url is null)),
  constraint graduate_brief_in_school check (brief_path is null or split_part(brief_path, '/', 1) = school_id::text)
);
create index on public.graduates (school_id, graduation_year desc);
create index on public.graduates (created_by);
create index on public.graduates (consent_recorded_by);
alter table public.graduates enable row level security;
create policy grad_all on public.graduates for all to authenticated
  using ((select public.is_school_staff()) and school_id = (select public.my_school())) with check ((select public.is_school_staff()) and school_id = (select public.my_school()));
create policy graduate_briefs_read on storage.objects for select to authenticated
  using (bucket_id = 'graduate-briefs' and public.is_school_staff() and (storage.foldername(name))[1] = public.my_school()::text and exists (select 1 from public.graduates g where g.brief_path = name and g.consent_given));
create policy graduate_briefs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'graduate-briefs' and public.is_school_staff() and (storage.foldername(name))[1] = public.my_school()::text);
