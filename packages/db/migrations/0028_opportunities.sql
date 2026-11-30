-- Stage 13 item 2: opportunities, review queue, school scope. Additive.
-- The pilot has one school. school_id exists so a school-specific opportunity
-- is enforceable in RLS; Entra/multi-tenancy work can extend it.
create table public.schools (id uuid primary key, name text not null);
insert into public.schools values ('5c000000-0000-0000-0000-000000000001', 'Indus International School, Bangalore');
alter table public.schools enable row level security;
create policy schools_select on public.schools for select to authenticated using (true);
alter table public.users add column school_id uuid references public.schools (id) default '5c000000-0000-0000-0000-000000000001';
-- The self-update guard refuses non-admin updates even from SQL.
alter table public.users disable trigger users_self_tour_update_guard;
update public.users set school_id = null where role = 'epicenter_admin';
alter table public.users enable trigger users_self_tour_update_guard;
create index on public.users (school_id);

create or replace function public.my_school() returns uuid
  language sql stable security definer set search_path = '' as $$
  select u.school_id from public.users u where u.id = auth.uid();
$$;
create or replace function public.is_school_staff() returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('counsellor', 'head_of_counselling'), false);
$$;
revoke execute on function public.my_school(), public.is_school_staff() from public, anon;
grant execute on function public.my_school(), public.is_school_staff() to authenticated;

create or replace function public.guard_platform_roles() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.role in ('parent', 'epicenter_admin') and (tg_op = 'INSERT' or old.role is distinct from new.role) then
      raise exception 'this role cannot be assigned here';
    end if;
    if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
      raise exception 'school cannot be changed here';
    end if;
  end if;
  return new;
end;
$$;

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 3 and 160),
  organiser text not null,
  type text not null check (type in ('competition', 'olympiad', 'research', 'summer_school', 'essay_contest', 'course', 'internship', 'community_project', 'publication')),
  subjects text[] not null check (cardinality(subjects) > 0),
  vertical text not null check (vertical in ('academic', 'co_curricular', 'super_curricular', 'extracurricular', 'community_impact')),
  grades smallint[] not null default '{9,10,11,12}',
  india_eligible boolean,                    -- null: the official page does not say
  eligibility_notes text,
  cost_type text not null default 'free' check (cost_type in ('free', 'paid')),
  cost_note text,
  pay_to_play boolean not null default false,
  effort_hours smallint not null check (effort_hours > 0),
  format text not null default 'online' check (format in ('online', 'in_person', 'hybrid')),
  location text,
  deadline date,                             -- this cycle, from the official page
  last_deadline date,                        -- last cycle's, once it has passed
  event_date date,
  recurring boolean not null default true,
  self_paced boolean not null default false,
  registration_url text not null check (registration_url ~ '^https://'),
  source_url text not null check (source_url ~ '^https://'),
  evidence jsonb not null default '[]',      -- text read on the official page
  grounding_urls text[] not null default '{}',
  ib_links text[] not null default '{}',
  value_note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  scope text not null default 'global' check (scope in ('global', 'school')),
  school_id uuid references public.schools (id) on delete cascade,
  discovered boolean not null default false,
  verified_at timestamptz,
  verified_by uuid references public.users (id) on delete set null,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint opp_scope check ((scope = 'school') = (school_id is not null)),
  constraint opp_approved_is_verified check (status <> 'approved' or verified_at is not null),
  constraint opp_self_paced_undated check (not (self_paced and deadline is not null))
);
create unique index opportunities_dedupe on public.opportunities (lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g')), coalesce(school_id, '00000000-0000-0000-0000-000000000000'), organiser);
create index on public.opportunities (status, scope);
create index on public.opportunities (school_id);
create index on public.opportunities (verified_by);
create index on public.opportunities (created_by);

create table public.opportunity_hides (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  hidden_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (opportunity_id, school_id)
);
create index on public.opportunity_hides (school_id);
create index on public.opportunity_hides (hidden_by);
create table public.opportunity_flags (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  reason text not null check (reason in ('link_broken', 'wrong_deadline', 'expired', 'not_eligible', 'other')),
  detail text check (length(detail) <= 300),
  flagged_by uuid references public.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.opportunity_flags (opportunity_id);
create index on public.opportunity_flags (flagged_by);
create table public.discovery_runs (
  id uuid primary key default gen_random_uuid(),
  subject text not null, type text not null, grade smallint not null,
  candidates integer not null, inserted integer not null, duplicates integer not null, searches integer not null,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.discovery_runs (created_by);

create or replace function public.hidden_for_my_school(target uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.opportunity_hides h where h.opportunity_id = target and h.school_id = public.my_school());
$$;
revoke execute on function public.hidden_for_my_school(uuid) from public, anon;
grant execute on function public.hidden_for_my_school(uuid) to authenticated;

alter table public.opportunities enable row level security;
alter table public.opportunity_hides enable row level security;
alter table public.opportunity_flags enable row level security;
alter table public.discovery_runs enable row level security;

-- A student sees approved entries only, for everyone or for their school, that
-- their school has not hidden.
create policy opp_student on public.opportunities for select to authenticated
  using (public.my_role() = 'student' and status = 'approved' and (scope = 'global' or school_id = public.my_school()) and not public.hidden_for_my_school(id));
create policy opp_staff on public.opportunities for select to authenticated
  using (public.is_school_staff() and ((scope = 'global' and status in ('approved', 'expired')) or school_id = public.my_school()));
create policy opp_admin on public.opportunities for select to authenticated using (public.is_epicenter_admin() and scope = 'global');
create policy opp_insert on public.opportunities for insert to authenticated with check (
  (public.is_epicenter_admin() and scope = 'global') or (public.is_school_staff() and scope = 'school' and school_id = public.my_school()));
create policy opp_update on public.opportunities for update to authenticated
  using ((public.is_epicenter_admin() and scope = 'global') or (public.is_school_staff() and scope = 'school' and school_id = public.my_school()))
  with check ((public.is_epicenter_admin() and scope = 'global') or (public.is_school_staff() and scope = 'school' and school_id = public.my_school()));

create policy hide_all on public.opportunity_hides for all to authenticated
  using (public.is_school_staff() and school_id = public.my_school()) with check (public.is_school_staff() and school_id = public.my_school());
create policy flag_insert on public.opportunity_flags for insert to authenticated
  with check (public.is_school_staff() and flagged_by = auth.uid() and resolved_at is null);
create policy flag_select on public.opportunity_flags for select to authenticated using (public.is_epicenter_admin() or flagged_by = auth.uid());
create policy flag_update on public.opportunity_flags for update to authenticated using (public.is_epicenter_admin()) with check (public.is_epicenter_admin());
create policy disc_all on public.discovery_runs for all to authenticated using (public.is_epicenter_admin()) with check (public.is_epicenter_admin());

-- Whoever approves is recorded as the verifier, by the server.
create or replace function public.stamp_opportunity() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.created_by := coalesce(auth.uid(), new.created_by); end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved' or new.deadline is distinct from old.deadline) and auth.uid() is not null
     -- the expiry sweep changes dates without anyone having verified anything
     and current_setting('epicenter.expiring', true) is distinct from 'on' then
    new.verified_at := now(); new.verified_by := auth.uid();
  end if;
  return new;
end;
$$;
create trigger stamp_opportunity before insert or update on public.opportunities for each row execute function public.stamp_opportunity();
revoke execute on function public.stamp_opportunity() from public, anon, authenticated;

-- Run on page load (no scheduler): a passed deadline expires the entry, or
-- rolls a yearly one to "next cycle expected". It never invents a new date.
create or replace function public.expire_opportunities() returns void
  language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  perform set_config('epicenter.expiring', 'on', true);
  update public.opportunities set last_deadline = deadline, deadline = null where status = 'approved' and recurring and deadline < today;
  update public.opportunities set status = 'expired', last_deadline = deadline where status = 'approved' and not recurring and deadline < today;
  update public.opportunities set event_date = null where event_date < today;
  perform set_config('epicenter.expiring', 'off', true);
end;
$$;
revoke execute on function public.expire_opportunities() from public, anon;
grant execute on function public.expire_opportunities() to authenticated;
