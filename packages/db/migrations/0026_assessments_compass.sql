-- Stage 13 item 1: Student Compass. Additive except the ai_action_log CHECK,
-- which Postgres cannot widen in place (every existing value stays valid).
-- Definitions are data: a new test needs rows here, not code.

create table public.assessments (
  id text primary key,                       -- e.g. 'interests-v1'
  key text not null,
  version smallint not null,
  kind text not null check (kind in ('checklist', 'likert', 'timed_choice', 'open_text')),
  title text not null,
  summary text not null,
  instructions text not null,
  minutes smallint not null,
  time_limit_seconds integer,
  attribution text not null,
  attribution_url text,
  position smallint not null default 0,
  active boolean not null default true,
  unique (key, version)
);
create table public.assessment_items (
  id text primary key,
  assessment_id text not null references public.assessments (id) on delete cascade,
  position smallint not null,
  section text not null,
  prompt text not null,
  options jsonb not null default '[]',       -- [{value,label?,figure?}]
  figure jsonb,
  unique (assessment_id, position)
);
-- Answer keys live apart with no policies at all: no client role can read them.
create table public.assessment_item_keys (
  item_id text primary key references public.assessment_items (id) on delete cascade,
  scale text not null,
  points jsonb not null                      -- { answer: points }
);
create table public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  assessment_id text not null references public.assessments (id),
  status text not null default 'in_progress' check (status in ('in_progress', 'complete')),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  completed_at timestamptz
);
create unique index assessment_attempts_one_open on public.assessment_attempts (student_id, assessment_id) where status = 'in_progress';
create index on public.assessment_attempts (student_id);
create index on public.assessment_attempts (assessment_id);
create table public.assessment_responses (
  attempt_id uuid not null references public.assessment_attempts (id) on delete cascade,
  item_id text not null references public.assessment_items (id),
  value text not null check (length(value) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (attempt_id, item_id)
);
create index on public.assessment_responses (item_id);
create table public.assessment_results (
  attempt_id uuid primary key references public.assessment_attempts (id) on delete cascade,
  student_id uuid not null references public.users (id) on delete cascade,
  assessment_key text not null,
  scores jsonb not null,                     -- { scale: { raw, max, items } }
  created_at timestamptz not null default now()
);
create index on public.assessment_results (student_id);

-- Staff-only draft. counsellor_content may draw on private notes, so a student
-- has no policy here; student_draft is built from shared material only.
create table public.student_compass (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  version integer not null,
  evidence jsonb not null,
  counsellor_content jsonb not null,
  student_draft jsonb not null,
  ai_used boolean not null,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, version)
);
create index on public.student_compass (created_by);
create table public.compass_releases (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  version integer not null,
  content jsonb not null,
  ai_used boolean not null,
  released_by uuid references public.users (id) on delete set null,
  released_at timestamptz not null default now(),
  unique (student_id, version)
);
create index on public.compass_releases (released_by);

alter table public.assessments enable row level security;
alter table public.assessment_items enable row level security;
alter table public.assessment_item_keys enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.assessment_responses enable row level security;
alter table public.assessment_results enable row level security;
alter table public.student_compass enable row level security;
alter table public.compass_releases enable row level security;
revoke all on public.assessment_item_keys from anon, authenticated;

create policy asmt_select on public.assessments for select to authenticated using (true);
create policy asmt_items_select on public.assessment_items for select to authenticated using (true);

create policy att_select on public.assessment_attempts for select to authenticated
  using (student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
create policy att_insert on public.assessment_attempts for insert to authenticated
  with check (student_id = auth.uid() and public.my_role() = 'student' and status = 'in_progress');
-- No update policy: only complete_assessment() can finish an attempt.

-- Owns the attempt, it is still open, and the clock has not run out.
create or replace function public.can_answer(target uuid, item text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assessment_attempts a
    join public.assessment_items i on i.assessment_id = a.assessment_id
    where a.id = target and i.id = item and a.student_id = auth.uid()
      and a.status = 'in_progress' and (a.expires_at is null or now() <= a.expires_at)
  );
$$;
create policy resp_select on public.assessment_responses for select to authenticated
  using (exists (select 1 from public.assessment_attempts a where a.id = attempt_id
    and (a.student_id = auth.uid() or public.counsels_student(a.student_id) or public.is_head())));
create policy resp_insert on public.assessment_responses for insert to authenticated
  with check (public.can_answer(attempt_id, item_id));
create policy resp_update on public.assessment_responses for update to authenticated
  using (public.can_answer(attempt_id, item_id)) with check (public.can_answer(attempt_id, item_id));

-- Results go to the counsellor first. The student has no policy on them.
create policy res_select on public.assessment_results for select to authenticated
  using (public.counsels_student(student_id) or public.is_head());

create policy compass_staff_select on public.student_compass for select to authenticated
  using (public.counsels_student(student_id) or public.is_head());
create policy compass_staff_insert on public.student_compass for insert to authenticated
  with check (public.counsels_student(student_id) or public.is_head());

create policy crel_select on public.compass_releases for select to authenticated
  using (student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
create policy crel_insert on public.compass_releases for insert to authenticated
  with check ((public.counsels_student(student_id) or public.is_head()) and released_by = auth.uid());
create policy crel_delete on public.compass_releases for delete to authenticated
  using (public.counsels_student(student_id) or public.is_head());

-- The server owns the clock: a client cannot backdate a start or extend a limit.
create or replace function public.assessment_attempt_defaults() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare secs integer;
begin
  select time_limit_seconds into secs from public.assessments where id = new.assessment_id and active;
  if not found then raise exception 'assessment not available'; end if;
  new.started_at := now();
  new.completed_at := null;
  new.expires_at := case when secs is null then null else now() + make_interval(secs => secs) end;
  return new;
end;
$$;
create trigger assessment_attempt_defaults before insert on public.assessment_attempts
  for each row execute function public.assessment_attempt_defaults();

-- Scoring: sum of keyed points per scale. Runs here because the keys are not
-- readable by any client, and so that a student cannot write their own result.
create or replace function public.complete_assessment(target uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare att public.assessment_attempts; asmt public.assessments; total int; answered int; sc jsonb;
begin
  select * into att from public.assessment_attempts where id = target for update;
  if att.id is null or att.student_id is distinct from auth.uid() then raise exception 'not your attempt'; end if;
  if att.status <> 'in_progress' then raise exception 'already complete'; end if;
  select * into asmt from public.assessments where id = att.assessment_id;
  select count(*) into total from public.assessment_items where assessment_id = asmt.id;
  select count(*) into answered from public.assessment_responses where attempt_id = target and btrim(value) <> '';
  -- A timed test may be handed in with blanks; the others must be finished.
  if asmt.time_limit_seconds is null and answered < total then raise exception 'unanswered items remain'; end if;
  select coalesce(jsonb_object_agg(s.scale, jsonb_build_object('raw', s.raw, 'max', s.max, 'items', s.n)), '{}') into sc
  from (
    select k.scale, count(*) n,
      sum(coalesce((k.points ->> r.value)::numeric, 0)) raw,
      sum((select max(v::numeric) from jsonb_each_text(k.points) e(p, v))) max
    from public.assessment_items i
    join public.assessment_item_keys k on k.item_id = i.id
    left join public.assessment_responses r on r.item_id = i.id and r.attempt_id = target
    where i.assessment_id = asmt.id group by k.scale
  ) s;
  insert into public.assessment_results (attempt_id, student_id, assessment_key, scores)
  values (target, att.student_id, asmt.key, sc);
  update public.assessment_attempts set status = 'complete', completed_at = now() where id = target;
  insert into public.notifications (user_id, type, title, cta_label, cta_href)
  select sp.assigned_counsellor_id, 'assessment_complete', 'A student completed an assessment', 'Review Compass',
         '/counsellor/students/' || att.student_id || '/compass'
  from public.student_profiles sp where sp.user_id = att.student_id and sp.assigned_counsellor_id is not null;
end;
$$;

revoke execute on function public.can_answer(uuid, text), public.complete_assessment(uuid), public.assessment_attempt_defaults() from public, anon;
revoke execute on function public.assessment_attempt_defaults() from authenticated;
grant execute on function public.can_answer(uuid, text), public.complete_assessment(uuid) to authenticated;

alter table public.ai_action_log drop constraint ai_action_log_feature_check;
alter table public.ai_action_log add constraint ai_action_log_feature_check check (feature in (
  'clean_up', 'nudge', 'digest', 'risk_flag', 'reassignment_snapshot',
  'stalled_alert', 'essay_feedback', 'checklist_extraction', 'meeting_prep',
  'onboarding_extraction', 'university_recommendation', 'meeting_transcription',
  'student_compass', 'opportunity_discovery', 'profile_plan', 'monthly_report'
));

-- Two new roles (Stage 13 items 2 and 4). Neither can be self-assigned: sign-up
-- metadata is ignored for them, and a role change to them is refused for every
-- API caller, including the school admin. They are set by SQL or by a
-- security-definer function only.
alter table public.users drop constraint users_role_check;
alter table public.users add constraint users_role_check
  check (role in ('admin', 'head_of_counselling', 'counsellor', 'student', 'parent', 'epicenter_admin'));
create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare wanted text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
begin
  if wanted not in ('student', 'counsellor', 'head_of_counselling', 'admin') then wanted := 'student'; end if;
  insert into public.users (id, email, full_name, role)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', wanted)
  on conflict (id) do nothing;
  return new;
end;
$$;
create or replace function public.guard_platform_roles() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and new.role in ('parent', 'epicenter_admin')
     and (tg_op = 'INSERT' or old.role is distinct from new.role) then
    raise exception 'this role cannot be assigned here';
  end if;
  return new;
end;
$$;
create trigger guard_platform_roles before insert or update on public.users
  for each row execute function public.guard_platform_roles();
revoke execute on function public.guard_platform_roles() from public, anon, authenticated;

create or replace function public.is_epicenter_admin() returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'epicenter_admin', false);
$$;
revoke execute on function public.is_epicenter_admin() from public, anon;
grant execute on function public.is_epicenter_admin() to authenticated;

-- Test definitions are platform data: the Epicenter admin adds them. Keys are
-- write-only even for them.
create policy asmt_admin_insert on public.assessments for insert to authenticated with check (public.is_epicenter_admin());
create policy asmt_items_admin_insert on public.assessment_items for insert to authenticated with check (public.is_epicenter_admin());
grant insert on public.assessment_item_keys to authenticated;
create policy asmt_keys_admin_insert on public.assessment_item_keys for insert to authenticated with check (public.is_epicenter_admin());
