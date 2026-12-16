-- Stage 16, item 7: "Start new academic year". Admin or Head of Counselling only.
-- p_commit = false returns the dry-run preview and writes nothing. p_commit = true
-- opens the new year, promotes every active Grade 9–11 enrolment one grade,
-- marks Grade 12 enrolments graduated and archives those students to the
-- Graduates Archive (no consent recorded: staff add it later, as today), then
-- closes the old year. Nothing is deleted.
--
-- p_only limits the run to named students and leaves which year is current
-- alone. It exists so the end-to-end test can run the real function on test
-- accounts without moving the demo students. Only a full run flips the year.

alter table public.graduates add column student_id uuid references public.users (id) on delete set null;
create unique index graduates_one_per_student on public.graduates (student_id) where student_id is not null;

create or replace function public.academic_year_rollover(
  p_label text, p_start date, p_end date, p_commit boolean default false, p_only uuid[] default null
) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  cur public.academic_years%rowtype;
  nxt uuid;
  promote jsonb; leavers jsonb; skipped int;
  grad_year smallint;
begin
  if not (public.is_head() or public.is_admin()) then raise exception 'Only an administrator or the Head of Counselling can start a new academic year.' using errcode = '42501'; end if;
  if p_label !~ '^20[0-9]{2}-[0-9]{2}$' then raise exception 'Label must look like 2027-28.'; end if;
  if p_end <= p_start then raise exception 'The year must end after it starts.'; end if;
  perform pg_advisory_xact_lock(hashtext('academic_year_rollover'));
  select * into cur from public.academic_years where is_current;
  if not found then raise exception 'There is no current academic year.'; end if;
  if p_start <= cur.start_date then raise exception 'The new year must start after %.', cur.label; end if;
  if p_only is null and exists (select 1 from public.academic_years where label = p_label) then raise exception 'Academic year % already exists.', p_label; end if;
  grad_year := extract(year from cur.end_date)::smallint;

  select coalesce(jsonb_agg(jsonb_build_object('grade', g, 'count', n) order by g), '[]') into promote from (
    select e.grade g, count(*) n from public.student_enrolments e
    where e.academic_year_id = cur.id and e.status = 'active' and e.grade < 12 and (p_only is null or e.student_id = any (p_only))
    group by e.grade) x;
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'name', coalesce(u.full_name, u.email)) order by u.full_name), '[]') into leavers
  from public.student_enrolments e join public.users u on u.id = e.student_id
  where e.academic_year_id = cur.id and e.status = 'active' and e.grade = 12 and (p_only is null or e.student_id = any (p_only));
  select count(*) into skipped from public.student_profiles sp
  where (p_only is null or sp.user_id = any (p_only))
    and not exists (select 1 from public.student_enrolments e where e.student_id = sp.user_id and e.academic_year_id = cur.id and e.status = 'active');

  if not p_commit then
    return jsonb_build_object('dry_run', true, 'from', cur.label, 'to', p_label, 'promote', promote, 'leavers', leavers, 'skipped', skipped, 'graduation_year', grad_year);
  end if;

  insert into public.academic_years (label, start_date, end_date, is_current) values (p_label, p_start, p_end, false)
  on conflict (label) do nothing;
  select id into nxt from public.academic_years where label = p_label;
  if nxt = cur.id then raise exception 'The new year must differ from the current one.'; end if;

  -- Promote: a new enrolment one grade up, same section and counsellor.
  insert into public.student_enrolments (student_id, academic_year_id, grade, section, counsellor_id)
  select e.student_id, nxt, e.grade + 1, e.section, e.counsellor_id from public.student_enrolments e
  where e.academic_year_id = cur.id and e.status = 'active' and e.grade < 12 and (p_only is null or e.student_id = any (p_only))
  on conflict (student_id, academic_year_id) do nothing;
  -- Archive leavers. Their university and course come from an accepted offer, when there is one.
  insert into public.graduates (school_id, full_name, graduation_year, university, course, student_id, created_by, record)
  select coalesce(u.school_id, '5c000000-0000-0000-0000-000000000001'), left(coalesce(u.full_name, u.email), 120), grad_year,
         acc.university_name, acc.course, u.id, auth.uid(), jsonb_build_object('archived_from', cur.label)
  from public.student_enrolments e join public.users u on u.id = e.student_id
  left join lateral (
    select s.university_name, s.course from public.applications a join public.shortlist_entries s on s.id = a.shortlist_entry_id
    where a.student_id = u.id and a.decision = 'accepted' limit 1) acc on true
  where e.academic_year_id = cur.id and e.status = 'active' and e.grade = 12 and (p_only is null or e.student_id = any (p_only))
  on conflict (student_id) where student_id is not null do nothing;
  insert into public.student_events (student_id, type, payload, academic_year_id, actor_id)
  select e.student_id, case when e.grade = 12 then 'graduated' else 'promoted' end,
         jsonb_build_object('from', cur.label, 'to', p_label, 'grade', e.grade), cur.id, auth.uid()
  from public.student_enrolments e
  where e.academic_year_id = cur.id and e.status = 'active' and (p_only is null or e.student_id = any (p_only));
  update public.student_enrolments e set status = case when e.grade = 12 then 'graduated' else 'promoted' end
  where e.academic_year_id = cur.id and e.status = 'active' and (p_only is null or e.student_id = any (p_only));

  if p_only is null then
    update public.academic_years set is_current = false, closed_at = now() where id = cur.id;
    update public.academic_years set is_current = true where id = nxt;
  end if;
  -- The profile's grade follows the new enrolment (leavers stay at 12).
  update public.student_profiles sp set grade = e.grade from public.student_enrolments e
  where e.student_id = sp.user_id and e.academic_year_id = nxt and e.status = 'active' and sp.grade is distinct from e.grade
    and (p_only is null or sp.user_id = any (p_only));

  return jsonb_build_object('dry_run', false, 'from', cur.label, 'to', p_label, 'promote', promote, 'leavers', leavers, 'skipped', skipped, 'graduation_year', grad_year, 'year_id', nxt);
end;
$$;
revoke execute on function public.academic_year_rollover(text, date, date, boolean, uuid[]) from public, anon;
grant execute on function public.academic_year_rollover(text, date, date, boolean, uuid[]) to authenticated;

-- Undo a scoped run (p_only) before the year starts: only a year that has never
-- been current. Students go back to their current-year enrolment and grade, and
-- archive rows the run created (no consent yet) are removed. Used by the
-- rollover tests to leave the dev database as they found it.
create or replace function public.academic_year_discard(p_label text) returns integer
  language plpgsql security definer set search_path = '' as $$
declare cur public.academic_years%rowtype; yr public.academic_years%rowtype; n integer;
begin
  if not (public.is_head() or public.is_admin()) then raise exception 'Only an administrator or the Head of Counselling can do this.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('academic_year_rollover'));
  select * into cur from public.academic_years where is_current;
  select * into yr from public.academic_years where label = p_label;
  if not found then return 0; end if;
  if yr.is_current or yr.closed_at is not null then raise exception 'Only an upcoming year can be discarded.'; end if;
  with moved as (
    select e.student_id from public.student_enrolments e where e.academic_year_id = cur.id and e.status in ('promoted', 'graduated')
      and (exists (select 1 from public.student_enrolments n where n.student_id = e.student_id and n.academic_year_id = yr.id)
           or (e.status = 'graduated' and exists (select 1 from public.graduates g where g.student_id = e.student_id and g.record ->> 'archived_from' = cur.label and not g.consent_given)))
  ), back as (
    update public.student_enrolments e set status = 'active' from moved m where e.student_id = m.student_id and e.academic_year_id = cur.id returning e.student_id, e.grade
  ), grades as (
    update public.student_profiles sp set grade = b.grade from back b where sp.user_id = b.student_id returning sp.user_id
  ), grads as (
    delete from public.graduates g using back b where g.student_id = b.student_id and g.record ->> 'archived_from' = cur.label and not g.consent_given returning g.id
  )
  select count(*) into n from back;
  delete from public.student_enrolments where academic_year_id = yr.id;
  delete from public.academic_years where id = yr.id;
  return n;
end;
$$;
revoke execute on function public.academic_year_discard(text) from public, anon;
grant execute on function public.academic_year_discard(text) to authenticated;
