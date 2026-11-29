-- Stage 12 item 3: alumni directory and counsellor-approved buddy requests.
-- Additive only. Alumni are counsellor-managed profiles, not logins; a future
-- alumni role can claim one through claimed_by. No policy lets a student and an
-- alumnus contact each other, and no student contact detail is stored here.
create table public.alumni_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  indus_graduation_year smallint not null,
  university_id uuid references public.universities (id) on delete set null,
  university_name text not null,
  course text not null,
  class_year smallint not null,
  country text not null,
  current_position text,
  linkedin_url text check (linkedin_url is null or linkedin_url ~ '^https://(www\.)?linkedin\.com/in/'),
  bio text,
  open_to_mentoring boolean not null default false,
  help_topics text[] not null default '{}',
  is_demo boolean not null default false,
  is_published boolean not null default true,
  claimed_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- A made-up person must never carry a link that could reach a real one.
  constraint alumni_demo_no_linkedin check (not is_demo or linkedin_url is null)
);
create index on public.alumni_profiles (university_id);
alter table public.alumni_profiles enable row level security;
create policy alumni_select on public.alumni_profiles for select to authenticated
  using (is_published or public.is_counsellor() or public.is_head());
create policy alumni_insert on public.alumni_profiles for insert to authenticated
  with check (public.is_counsellor() or public.is_head());
create policy alumni_update on public.alumni_profiles for update to authenticated
  using (public.is_counsellor() or public.is_head())
  with check (public.is_counsellor() or public.is_head());

create table public.buddy_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  alumni_id uuid not null references public.alumni_profiles (id) on delete cascade,
  reason text not null check (length(reason) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by uuid references public.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index buddy_requests_one_open on public.buddy_requests (student_id, alumni_id) where status <> 'declined';
create index on public.buddy_requests (alumni_id);
alter table public.buddy_requests enable row level security;
create policy br_select on public.buddy_requests for select to authenticated
  using (student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
-- A student can only ask, for themselves, as pending. There is no student
-- update policy, so only a counsellor can ever approve.
create policy br_insert on public.buddy_requests for insert to authenticated
  with check (
    student_id = auth.uid() and public.my_role() = 'student'
    and status = 'pending' and decided_by is null and decided_at is null
    and exists (select 1 from public.alumni_profiles a where a.id = alumni_id and a.is_published and a.open_to_mentoring)
  );
create policy br_update on public.buddy_requests for update to authenticated
  using (public.counsels_student(student_id) or public.is_head())
  with check (public.counsels_student(student_id) or public.is_head());

-- Students cannot write a counsellor's notifications under RLS, so the new
-- request notification comes from a trigger with a fixed, request-free shape.
create or replace function public.notify_buddy_request() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, type, title, cta_label, cta_href)
  select sp.assigned_counsellor_id, 'buddy_request', 'New alumni buddy request', 'Review request', '/counsellor/alumni'
  from public.student_profiles sp
  where sp.user_id = new.student_id and sp.assigned_counsellor_id is not null;
  return new;
end;
$$;
revoke execute on function public.notify_buddy_request() from public, anon, authenticated;
create trigger buddy_request_notify after insert on public.buddy_requests
  for each row execute function public.notify_buddy_request();
