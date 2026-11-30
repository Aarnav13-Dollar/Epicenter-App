-- Stage 13 item 3: Profile Builder plan, counsellor overrides, monthly reports.
alter table public.student_profiles drop constraint student_profiles_grade_check;
alter table public.student_profiles add constraint student_profiles_grade_check check (grade between 9 and 12);

create or replace function public.has_completed_assessment(target uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assessment_attempts a where a.student_id = target and a.status = 'complete');
$$;
-- One plan per student, built only from material the student may see.
create table public.profile_plans (
  student_id uuid primary key references public.users (id) on delete cascade,
  context_hash text not null, content jsonb not null, ai_used boolean not null default false,
  refreshed_at timestamptz not null default now()
);
create table public.plan_overrides (
  student_id uuid not null references public.users (id) on delete cascade,
  item_key text not null check (length(item_key) <= 80),
  action text not null check (action in ('pin', 'remove', 'add')),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (student_id, item_key, action)
);
create index on public.plan_overrides (created_by);
create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  month date not null, facts jsonb not null, body text not null check (length(body) between 1 and 3000),
  ai_used boolean not null default false, status text not null default 'draft' check (status in ('draft', 'released')),
  created_by uuid references public.users (id) on delete set null,
  released_by uuid references public.users (id) on delete set null, released_at timestamptz,
  created_at timestamptz not null default now(), unique (student_id, month)
);
create index on public.monthly_reports (created_by);
create index on public.monthly_reports (released_by);
alter table public.tasks add column plan_key text, add column link_url text check (link_url is null or link_url ~ '^https://');
create unique index tasks_plan_key on public.tasks (student_id, plan_key) where plan_key is not null;

alter table public.profile_plans enable row level security;
alter table public.plan_overrides enable row level security;
alter table public.monthly_reports enable row level security;
create policy plan_select on public.profile_plans for select to authenticated
  using (student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
-- The gate is here, not only in the page: no finished test, no plan.
create policy plan_insert on public.profile_plans for insert to authenticated
  with check (((student_id = auth.uid() and public.my_role() = 'student') or public.counsels_student(student_id) or public.is_head()) and public.has_completed_assessment(student_id));
create policy plan_update on public.profile_plans for update to authenticated
  using ((student_id = auth.uid() and public.my_role() = 'student') or public.counsels_student(student_id) or public.is_head())
  with check (((student_id = auth.uid() and public.my_role() = 'student') or public.counsels_student(student_id) or public.is_head()) and public.has_completed_assessment(student_id));
create policy po_select on public.plan_overrides for select to authenticated
  using (student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
create policy po_write on public.plan_overrides for insert to authenticated with check (public.counsels_student(student_id) or public.is_head());
create policy po_delete on public.plan_overrides for delete to authenticated using (public.counsels_student(student_id) or public.is_head());
create policy mr_staff_select on public.monthly_reports for select to authenticated using (public.counsels_student(student_id) or public.is_head());
create policy mr_student on public.monthly_reports for select to authenticated using (student_id = auth.uid() and status = 'released');
create policy mr_insert on public.monthly_reports for insert to authenticated with check ((public.counsels_student(student_id) or public.is_head()) and status = 'draft');
create policy mr_update on public.monthly_reports for update to authenticated
  using (public.counsels_student(student_id) or public.is_head()) with check (public.counsels_student(student_id) or public.is_head());

-- Students cannot insert tasks. This adds exactly one, from the plan, as not
-- started, so it goes through tick-then-confirm like any other.
create or replace function public.add_plan_item(item_key text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); item jsonb; opp public.opportunities; ms uuid; tid uuid; due date; ttl text; link text; cat text;
begin
  if public.my_role() is distinct from 'student' or not public.has_completed_assessment(me) then raise exception 'not allowed'; end if;
  select i into item from public.profile_plans p, jsonb_array_elements(p.content -> 'items') i where p.student_id = me and i ->> 'key' = item_key limit 1;
  if item is null then raise exception 'not in your plan'; end if;
  select t.id into tid from public.tasks t where t.student_id = me and t.plan_key = item_key;
  if tid is not null then return tid; end if;
  ttl := left(item ->> 'title', 200); due := (item ->> 'date')::date; link := null;
  if item_key like 'opp:%' then
    -- The link, title and deadline come from the verified row, not from the saved plan.
    select * into opp from public.opportunities o where o.id = substring(item_key from 5)::uuid and o.status = 'approved'
      and (o.scope = 'global' or o.school_id = public.my_school()) and not public.hidden_for_my_school(o.id);
    if opp.id is null then raise exception 'no longer available'; end if;
    ttl := opp.title; link := opp.registration_url; due := coalesce(opp.deadline, due);
  end if;
  cat := case when item ->> 'type' in ('essay_contest', 'publication') then 'essay' when item ->> 'vertical' = 'academic' or item ->> 'type' = 'course' then 'academic' else 'ec' end;
  select id into ms from public.roadmap_milestones where student_id = me and template_source = 'profile_builder';
  if ms is null then insert into public.roadmap_milestones (student_id, title, template_source) values (me, 'Profile Builder', 'profile_builder') returning id into ms; end if;
  insert into public.tasks (milestone_id, student_id, title, category, assignee, status, due_date, plan_key, link_url)
  values (ms, me, ttl, cat, 'student', 'not_started', due, item_key, link) returning id into tid;
  return tid;
end;
$$;
revoke execute on function public.has_completed_assessment(uuid), public.add_plan_item(text) from public, anon;
grant execute on function public.has_completed_assessment(uuid), public.add_plan_item(text) to authenticated;
