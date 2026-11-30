-- Stage 13 item 4: parent role, invites, consent, family notes, family view.
-- A parent has NO policy on any student table. Everything they see comes from
-- family_view(), which checks link and current consent and returns only the
-- permitted fields. The student's preview calls the same function.
-- Recreates notes_visibility_check: private stays private, shared stays shared.

alter table public.notes drop constraint notes_visibility_check;
alter table public.notes add constraint notes_visibility_check check (visibility in ('private', 'shared', 'family'));
drop policy notes_select on public.notes;
create policy notes_select on public.notes for select to authenticated
  using ((student_id = auth.uid() and visibility in ('shared', 'family')) or public.counsels_student(student_id) or public.is_head());
alter table public.documents add column family_shared boolean not null default false;
alter table public.compass_releases add column family_released boolean not null default false;
create policy crel_update on public.compass_releases for update to authenticated
  using (public.counsels_student(student_id) or public.is_head()) with check (public.counsels_student(student_id) or public.is_head());

create table public.parent_invites (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%_@_%'),
  token_hash text not null unique,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at timestamptz, revoked_at timestamptz
);
create index on public.parent_invites (student_id);
create index on public.parent_invites (created_by);
create table public.parent_links (
  parent_id uuid not null references public.users (id) on delete cascade,
  student_id uuid not null references public.users (id) on delete cascade,
  invite_id uuid references public.parent_invites (id) on delete set null,
  created_at timestamptz not null default now(), primary key (parent_id, student_id)
);
create index on public.parent_links (student_id);
create index on public.parent_links (invite_id);
create table public.consent_texts (version text primary key, body text not null, active boolean not null default false, created_at timestamptz not null default now());
create unique index consent_one_active on public.consent_texts (active) where active;
create table public.parent_consents (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users (id) on delete cascade,
  student_id uuid not null references public.users (id) on delete cascade,
  version text not null references public.consent_texts (version),
  agreed_at timestamptz not null default now(), withdrawn_at timestamptz
);
create index on public.parent_consents (parent_id, student_id);
create index on public.parent_consents (student_id);
create index on public.parent_consents (version);
alter table public.parent_invites enable row level security;
alter table public.parent_links enable row level security;
alter table public.consent_texts enable row level security;
alter table public.parent_consents enable row level security;

create policy pi_select on public.parent_invites for select to authenticated using (public.counsels_student(student_id) or public.is_head());
create policy pi_insert on public.parent_invites for insert to authenticated
  with check ((public.counsels_student(student_id) or public.is_head()) and created_by = auth.uid() and used_at is null);
create policy pi_update on public.parent_invites for update to authenticated
  using (public.counsels_student(student_id) or public.is_head()) with check (public.counsels_student(student_id) or public.is_head());
create policy pl_select on public.parent_links for select to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());
create policy pl_delete on public.parent_links for delete to authenticated using (public.counsels_student(student_id) or public.is_head());
create policy ct_select on public.consent_texts for select to authenticated using (true);
create policy pc_select on public.parent_consents for select to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid() or public.counsels_student(student_id) or public.is_head());

create policy sp_insert_not_parent on public.student_profiles as restrictive for insert to authenticated
  with check (public.my_role() = 'student' or public.is_admin());

create or replace function public.parent_invite_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now(); new.expires_at := now() + interval '14 days'; new.used_at := null; new.revoked_at := null;
    if (select count(*) from public.parent_links l where l.student_id = new.student_id)
       + (select count(*) from public.parent_invites i where i.student_id = new.student_id and i.used_at is null and i.revoked_at is null and i.expires_at > now()) >= 2 then
      raise exception 'two parents already';
    end if;
  elsif auth.uid() is not null and current_setting('epicenter.accepting', true) is distinct from 'on'
    and (new.student_id, new.email, new.token_hash, new.created_by, new.created_at, new.expires_at) is distinct from (old.student_id, old.email, old.token_hash, old.created_by, old.created_at, old.expires_at)
    or (auth.uid() is not null and current_setting('epicenter.accepting', true) is distinct from 'on' and new.used_at is distinct from old.used_at) then
    raise exception 'an invite can only be revoked';
  end if;
  return new;
end;
$$;
create trigger parent_invite_guard before insert or update on public.parent_invites for each row execute function public.parent_invite_guard();

create or replace function public.guard_family_shared() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() is distinct from new.owner_id
     and (tg_op = 'INSERT' and new.family_shared or tg_op = 'UPDATE' and new.family_shared is distinct from old.family_shared) then
    raise exception 'only the student can share this with family';
  end if;
  return new;
end;
$$;
create trigger guard_family_shared before insert or update on public.documents for each row execute function public.guard_family_shared();

create or replace function public.use_parent_invite(token text, uid uuid, user_email text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare inv public.parent_invites;
begin
  select * into inv from public.parent_invites i where i.token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
    and i.used_at is null and i.revoked_at is null and i.expires_at > now() and i.email = lower(user_email) for update;
  if inv.id is null then return null; end if;
  perform set_config('epicenter.accepting', 'on', true);
  update public.parent_invites set used_at = now() where id = inv.id;
  perform set_config('epicenter.accepting', 'off', true);
  insert into public.parent_links (parent_id, student_id, invite_id) values (uid, inv.student_id, inv.id) on conflict do nothing;
  return inv.student_id;
end;
$$;
create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare wanted text := coalesce(new.raw_user_meta_data ->> 'role', 'student'); tok text := new.raw_user_meta_data ->> 'invite_token'; valid boolean := false;
begin
  if tok is not null then
    valid := exists (select 1 from public.parent_invites i where i.token_hash = encode(extensions.digest(tok, 'sha256'), 'hex')
      and i.used_at is null and i.revoked_at is null and i.expires_at > now() and i.email = lower(new.email));
  end if;
  if valid then wanted := 'parent';
  elsif tok is not null then raise exception 'invite not valid';
  elsif wanted not in ('student', 'counsellor', 'head_of_counselling', 'admin') then wanted := 'student'; end if;
  insert into public.users (id, email, full_name, role)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', wanted) on conflict (id) do nothing;
  if valid then perform public.use_parent_invite(tok, new.id, new.email); end if;
  return new;
end;
$$;
create or replace function public.accept_parent_invite(token text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if public.my_role() is distinct from 'parent' then raise exception 'not a parent account'; end if;
  sid := public.use_parent_invite(token, auth.uid(), (select u.email from public.users u where u.id = auth.uid()));
  if sid is null then raise exception 'invite not valid'; end if;
  return sid;
end;
$$;
create or replace function public.parent_invite_valid(token text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parent_invites i where i.token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
    and i.used_at is null and i.revoked_at is null and i.expires_at > now());
$$;
create or replace function public.give_parent_consent(student uuid, consent_version text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'parent' or not exists (select 1 from public.parent_links l where l.parent_id = auth.uid() and l.student_id = student) then raise exception 'not linked'; end if;
  if not exists (select 1 from public.consent_texts t where t.version = consent_version and t.active) then raise exception 'consent text has changed'; end if;
  insert into public.parent_consents (parent_id, student_id, version) values (auth.uid(), student, consent_version);
end;
$$;
create or replace function public.withdraw_parent_consent(student uuid) returns void
  language sql security definer set search_path = '' as $$
  update public.parent_consents set withdrawn_at = now() where parent_id = auth.uid() and student_id = student and withdrawn_at is null;
$$;
create or replace function public.parent_can_view(target uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'parent', false)
    and exists (select 1 from public.parent_links l where l.parent_id = auth.uid() and l.student_id = target)
    and exists (select 1 from public.parent_consents c join public.consent_texts t on t.version = c.version and t.active
      where c.parent_id = auth.uid() and c.student_id = target and c.withdrawn_at is null);
$$;
create or replace function public.my_children() returns table (student_id uuid, first_name text, consented boolean)
  language sql stable security definer set search_path = '' as $$
  select l.student_id, split_part(coalesce(u.full_name, 'Your child'), ' ', 1), public.parent_can_view(l.student_id)
  from public.parent_links l join public.users u on u.id = l.student_id
  where l.parent_id = auth.uid() and public.my_role() = 'parent' order by 2;
$$;

create or replace function public.family_view(target uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; r jsonb;
begin
  if not (public.parent_can_view(target) or (auth.uid() = target and public.my_role() = 'student')) then return null; end if;
  select jsonb_build_object(
    'student', (select jsonb_build_object('name', u.full_name, 'grade', p.grade, 'major', p.intended_major, 'countries', p.preferred_countries)
      from public.users u join public.student_profiles p on p.user_id = u.id where u.id = target),
    'plan', coalesce((select jsonb_agg(jsonb_build_object('title', i ->> 'title', 'date', i ->> 'date', 'dateKind', i ->> 'dateKind', 'hours', i -> 'hours', 'vertical', i ->> 'vertical', 'reasons', i -> 'reasons'))
      from public.profile_plans pp, jsonb_array_elements(pp.content -> 'items') i where pp.student_id = target and i ->> 'horizon' = 'now' and (i ->> 'date' is null or (i ->> 'date')::date >= today)), '[]'),
    'deadlines', coalesce((select jsonb_agg(jsonb_build_object('title', t.title, 'date', t.due_date, 'status', t.status) order by t.due_date)
      from (select * from public.tasks t where t.student_id = target and t.assignee = 'student' and t.status <> 'complete' and t.due_date >= today order by t.due_date limit 8) t), '[]'),
    'shortlist', coalesce((select jsonb_agg(jsonb_build_object('university', s.university_name, 'course', s.course, 'country', s.country, 'category', s.category, 'deadline', s.deadline,
        'application', (select a.status from public.applications a where a.shortlist_entry_id = s.id limit 1), 'decision', (select a.decision from public.applications a where a.shortlist_entry_id = s.id limit 1)) order by s.university_name)
      from public.shortlist_entries s where s.student_id = target and s.status = 'approved'), '[]'),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'month', m.month, 'body', m.body, 'ai_used', m.ai_used, 'facts', m.facts) order by m.month desc)
      from public.monthly_reports m where m.student_id = target and m.status = 'released'), '[]'),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'text', n.final_text, 'ai_cleaned', n.ai_cleaned, 'created_at', n.created_at) order by n.created_at desc)
      from public.notes n where n.student_id = target and n.visibility = 'family'), '[]'),
    'meetings', coalesce((select jsonb_agg(jsonb_build_object('starts_at', e.starts_at) order by e.starts_at)
      from (select * from public.calendar_events e where e.student_id = target and e.starts_at >= now() order by e.starts_at limit 3) e), '[]'),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'path', d.storage_path, 'uploaded_at', d.uploaded_at) order by d.uploaded_at desc)
      from public.documents d where d.owner_id = target and d.family_shared), '[]'),
    'compass', (select jsonb_agg(c ->> 'text') from (select content from public.compass_releases where student_id = target and family_released order by version desc limit 1) cr, jsonb_array_elements(cr.content -> 'summary') c)
  ) into r;
  return r;
end;
$$;

create or replace function public.family_can_read_document(path text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents d where d.storage_path = path and d.family_shared and public.parent_can_view(d.owner_id));
$$;
create policy documents_select_family on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.family_can_read_document(name));

create or replace function public.notify_parents_report() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'released' and (tg_op = 'INSERT' or old.status is distinct from 'released') then
    insert into public.notifications (user_id, type, title, cta_label, cta_href)
    select l.parent_id, 'parent_report', 'A new monthly report is ready', 'Read it', '/parent?child=' || new.student_id
    from public.parent_links l where l.student_id = new.student_id
      and exists (select 1 from public.parent_consents c join public.consent_texts t on t.version = c.version and t.active where c.parent_id = l.parent_id and c.student_id = l.student_id and c.withdrawn_at is null);
  end if;
  return new;
end;
$$;
create trigger notify_parents_report after insert or update on public.monthly_reports for each row execute function public.notify_parents_report();
create or replace function public.parent_deadline_notices(target uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.parent_can_view(target) then return; end if;
  insert into public.notifications (user_id, type, title, cta_label, cta_href)
  select auth.uid(), 'parent_deadline', left(t.title, 120) || ' is due on ' || to_char(t.due_date, 'FMDD Mon'), 'View', '/parent?child=' || target || '#t-' || t.id
  from public.tasks t where t.student_id = target and t.assignee = 'student' and t.status <> 'complete' and t.due_date between today and today + 7
    and not exists (select 1 from public.notifications n where n.user_id = auth.uid() and n.type = 'parent_deadline' and n.cta_href like '%#t-' || t.id);
end;
$$;
revoke execute on function public.parent_invite_guard(), public.guard_family_shared(), public.use_parent_invite(text, uuid, text), public.handle_new_user(), public.notify_parents_report() from public, anon, authenticated;
revoke execute on function public.accept_parent_invite(text), public.give_parent_consent(uuid, text), public.withdraw_parent_consent(uuid), public.parent_can_view(uuid), public.my_children(), public.family_view(uuid), public.family_can_read_document(text), public.parent_deadline_notices(uuid), public.parent_invite_valid(text) from public, anon;
grant execute on function public.accept_parent_invite(text), public.give_parent_consent(uuid, text), public.withdraw_parent_consent(uuid), public.parent_can_view(uuid), public.my_children(), public.family_view(uuid), public.family_can_read_document(text), public.parent_deadline_notices(uuid) to authenticated;
grant execute on function public.parent_invite_valid(text) to anon, authenticated;

insert into public.consent_texts (version, active, body) values ('2026-11-v1', true, E'What Epicenter stores\nYour child''s school profile, subjects and scores, activities, assessment answers and results, university shortlist and applications, documents they upload, tasks and deadlines, and notes from counselling meetings.\n\nWho sees what\nYour child sees their own information. Their counsellor and the Head of Counselling see it so they can advise. You see a summary: the stage your child is at, this month''s priorities, deadlines, the approved shortlist, application status, upcoming meetings, released monthly reports, and notes marked for family. You do not see counsellor-only notes, notes shared only with your child, assessment results unless the counsellor shares a summary, or essays and documents unless your child shares them.\n\nHow AI is used\nEpicenter uses Google Gemini to help draft summaries and explanations. A counsellor reviews drafts before they are shared. AI does not decide anything about your child. Epicenter''s policy is to process children''s information only on Gemini''s paid service, under which Google does not use it to train its models.\n\nYour choices\nYou can withdraw this agreement at any time from your dashboard. You will then no longer see your child''s information here. To ask for information to be corrected or erased, contact the school''s counselling office.');
