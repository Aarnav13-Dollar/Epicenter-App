-- Stage 15 A4: wider opportunity types, sign-up tracking, roadmap placement.
alter table public.opportunities drop constraint opportunities_type_check;
alter table public.opportunities add constraint opportunities_type_check check (type in ('competition', 'olympiad', 'research', 'summer_school', 'essay_contest', 'course', 'internship', 'community_project', 'publication', 'event', 'paper', 'independent_project', 'reading_list'));
-- Self-directed work and a school's own ideas have no official page.
alter table public.opportunities alter column registration_url drop not null, alter column source_url drop not null;
alter table public.opportunities add constraint opp_has_official_page check (
  (registration_url is not null and source_url is not null) or type in ('paper', 'independent_project', 'reading_list') or scope = 'school');

alter table public.student_profiles add column predicted_grades jsonb not null default '{}';
alter table public.tasks add column description text check (length(description) <= 2000),
  add column vertical text check (vertical in ('academic', 'co_curricular', 'super_curricular', 'extracurricular', 'community_impact')),
  add column ib_link text check (ib_link in ('CAS', 'EE', 'IA', 'TOK'));

create table public.opportunity_tracking (
  student_id uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  status text not null check (status in ('interested', 'registered', 'completed')),
  evidence_path text, updated_at timestamptz not null default now(),
  primary key (student_id, opportunity_id),
  -- evidence can only point into the student's own folder
  constraint tracking_own_evidence check (evidence_path is null or split_part(evidence_path, '/', 1) = student_id::text)
);
create index on public.opportunity_tracking (opportunity_id);
alter table public.opportunity_tracking enable row level security;
create policy track_select on public.opportunity_tracking for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy track_insert on public.opportunity_tracking for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.my_role()) = 'student');
create policy track_update on public.opportunity_tracking for update to authenticated
  using (student_id = (select auth.uid()) and (select public.my_role()) = 'student') with check (student_id = (select auth.uid()));
create policy track_delete on public.opportunity_tracking for delete to authenticated using (student_id = (select auth.uid()));

-- Adding from the plan or from search. Still one task, not started, through
-- tick-then-confirm. The milestone is the student's own, or one of a fixed set of
-- season names, so this cannot be used to write free text onto a roadmap.
drop function public.add_plan_item(text);
create function public.add_plan_item(item_key text, milestone_title text default 'Profile Builder', milestone uuid default null, due_hint date default null) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); item jsonb; opp public.opportunities; ms uuid; tid uuid; due date; ttl text; link text; cat text; vert text; descr text; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if public.my_role() is distinct from 'student' or not public.has_completed_assessment(me) then raise exception 'not allowed'; end if;
  select i into item from public.profile_plans p, jsonb_array_elements(p.content -> 'items') i where p.student_id = me and i ->> 'key' = item_key limit 1;
  if item is null and item_key not like 'opp:%' then raise exception 'not in your plan'; end if;
  select t.id into tid from public.tasks t where t.student_id = me and t.plan_key = item_key;
  if tid is not null then return tid; end if;
  ttl := left(item ->> 'title', 200); due := (item ->> 'date')::date; link := null; vert := item ->> 'vertical';
  if item_key like 'opp:%' then
    select * into opp from public.opportunities o where o.id = substring(item_key from 5)::uuid and o.status = 'approved'
      and (o.scope = 'global' or o.school_id = public.my_school()) and not public.hidden_for_my_school(o.id);
    if opp.id is null then raise exception 'no longer available'; end if;
    ttl := opp.title; link := opp.registration_url; due := coalesce(opp.deadline, due, case when due_hint between today and today + 730 then due_hint end); vert := opp.vertical; descr := opp.value_note;
  end if;
  cat := case when coalesce(opp.type, item ->> 'type') in ('essay_contest', 'publication', 'paper') then 'essay' when vert = 'academic' or coalesce(opp.type, item ->> 'type') = 'course' then 'academic' else 'ec' end;
  if milestone is not null then select id into ms from public.roadmap_milestones where id = milestone and student_id = me; end if;
  if ms is null then
    if milestone_title !~ '^((Autumn|Spring) of Grade (9|1[0-2])|Summer (before|after) Grade (9|1[0-2])|Profile Builder)$' then milestone_title := 'Profile Builder'; end if;
    select id into ms from public.roadmap_milestones where student_id = me and lower(title) = lower(milestone_title) limit 1;
    if ms is null then insert into public.roadmap_milestones (student_id, title, template_source) values (me, milestone_title, 'profile_builder') returning id into ms; end if;
  end if;
  insert into public.tasks (milestone_id, student_id, title, category, assignee, status, due_date, plan_key, link_url, vertical, description)
  values (ms, me, ttl, cat, 'student', 'not_started', due, item_key, link, vert, descr) returning id into tid;
  return tid;
end;
$$;
revoke execute on function public.add_plan_item(text, text, uuid, date) from public, anon;
grant execute on function public.add_plan_item(text, text, uuid, date) to authenticated;
-- Plan reasons now draw on more, some of it not shared with parents.
create or replace function public.family_reasons(reasons jsonb) returns jsonb
  language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(coalesce(reasons, '[]')) x where x #>> '{}' !~* 'compass|notes|told us';
$$;
