-- Stage 16 Agent C (item 6): one template given to many students. Each student gets
-- their own milestones and tasks (not_started), linked to the template and to the batch.
-- Both functions are SECURITY INVOKER: the caller's RLS on tasks and milestones decides
-- whose roadmap can be written, so a counsellor cannot reach outside their caseload.
create table public.roadmap_assignments (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references public.roadmap_templates (id) on delete set null,
  template_title text not null,
  assigned_by uuid default auth.uid() references public.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  start_date date not null,
  student_ids uuid[] not null check (cardinality(student_ids) between 1 and 300),
  task_count integer not null default 0,
  undone_at timestamptz,
  undone_by uuid references public.users (id) on delete set null,
  undo_result jsonb
);
create index on public.roadmap_assignments (assigned_by, assigned_at desc);
create index on public.roadmap_assignments (template_id);
create index on public.roadmap_assignments (undone_by);
alter table public.roadmap_assignments enable row level security;
create policy ra_select on public.roadmap_assignments for select to authenticated
  using (assigned_by = (select auth.uid()) or (select public.is_head()));
create policy ra_insert on public.roadmap_assignments for insert to authenticated
  with check (assigned_by = (select auth.uid()) and (select public.my_role()) in ('counsellor', 'head_of_counselling') and undone_at is null);
create policy ra_update on public.roadmap_assignments for update to authenticated
  using (assigned_by = (select auth.uid()) or (select public.is_head()))
  with check (assigned_by = (select auth.uid()) or (select public.is_head()));

alter table public.roadmap_milestones
  add column template_id uuid references public.roadmap_templates (id) on delete set null,
  add column assignment_id uuid references public.roadmap_assignments (id) on delete set null;
alter table public.tasks
  add column template_id uuid references public.roadmap_templates (id) on delete set null,
  add column assignment_id uuid references public.roadmap_assignments (id) on delete set null;
create index on public.roadmap_milestones (assignment_id) where assignment_id is not null;
create index on public.roadmap_milestones (template_id) where template_id is not null;
create index on public.tasks (assignment_id) where assignment_id is not null;
create index on public.tasks (template_id) where template_id is not null;

-- A student may update their own task (mark done, evidence), but never its template links.
create function public.guard_task_template_links() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.template_id is distinct from old.template_id or new.assignment_id is distinct from old.assignment_id)
     and coalesce(public.my_role(), '') not in ('counsellor', 'head_of_counselling', 'admin') then
    raise exception 'Template links on a task can only be changed by staff' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tasks_template_links before update of template_id, assignment_id on public.tasks
  for each row execute function public.guard_task_template_links();

-- p_skip: {"<student id>": ["<milestone no>:<task no>", ...]} (1-based), the overlaps the counsellor chose to leave out.
-- A milestone whose title the student already has (ignoring case and spacing) is reused; otherwise a new one is made.
create function public.assign_roadmap_template(p_template uuid, p_students uuid[], p_start date default null, p_skip jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t public.roadmap_templates%rowtype; v_batch uuid; s uuid; m jsonb; tk jsonb; mi int; ti int; v_mid uuid;
  v_start date := coalesce(p_start, (now() at time zone 'Asia/Kolkata')::date); v_tasks int := 0; v_skip jsonb; v_ids uuid[];
begin
  if coalesce((select public.my_role()), '') not in ('counsellor', 'head_of_counselling') then
    raise exception 'Only counsellors can assign a roadmap' using errcode = '42501';
  end if;
  select * into t from public.roadmap_templates where id = p_template and archived_at is null;
  if not found then raise exception 'That template is not available' using errcode = 'P0002'; end if;
  select array_agg(distinct x) into v_ids from unnest(p_students) x where x is not null;
  if coalesce(cardinality(v_ids), 0) = 0 then raise exception 'Choose at least one student' using errcode = '22023'; end if;
  if cardinality(v_ids) > 300 then raise exception 'Too many students at once' using errcode = '22023'; end if;
  if not (select public.is_head()) and exists (select 1 from unnest(v_ids) x where x not in (select public.my_caseload_ids())) then
    raise exception 'Some of these students are not on your caseload' using errcode = '42501';
  end if;
  insert into public.roadmap_assignments (template_id, template_title, assigned_by, start_date, student_ids)
  values (t.id, t.title, auth.uid(), v_start, v_ids) returning id into v_batch;
  foreach s in array v_ids loop
    v_skip := coalesce(p_skip -> s::text, '[]'::jsonb); mi := 0;
    for m in select value from jsonb_array_elements(t.content -> 'milestones') loop
      mi := mi + 1; ti := 0; v_mid := null;
      for tk in select value from jsonb_array_elements(coalesce(m -> 'tasks', '[]'::jsonb)) loop
        ti := ti + 1;
        continue when v_skip ? (mi || ':' || ti);
        if v_mid is null then
          select id into v_mid from public.roadmap_milestones
            where student_id = s and lower(regexp_replace(btrim(title), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(m ->> 'title'), '\s+', ' ', 'g'))
            order by id limit 1;
          if v_mid is null then
            insert into public.roadmap_milestones (student_id, title, template_source, template_id, assignment_id)
            values (s, left(btrim(m ->> 'title'), 120), 'template', t.id, v_batch) returning id into v_mid;
          end if;
        end if;
        insert into public.tasks (student_id, milestone_id, title, category, assignee, status, due_date, description, template_id, assignment_id)
        values (s, v_mid, left(btrim(tk ->> 'title'), 200),
          case when tk ->> 'category' in ('academic', 'ec', 'essay', 'testing', 'documents_admin', 'other') then tk ->> 'category' else 'other' end,
          'student', 'not_started',
          case when jsonb_typeof(tk -> 'offset_days') = 'number' then v_start + least(greatest((tk ->> 'offset_days')::int, 0), 1000) end,
          nullif(left(btrim(coalesce(tk ->> 'description', '')), 2000), ''), t.id, v_batch);
        v_tasks := v_tasks + 1;
      end loop;
    end loop;
  end loop;
  update public.roadmap_assignments set task_count = v_tasks where id = v_batch;
  return jsonb_build_object('assignment_id', v_batch, 'students', cardinality(v_ids), 'tasks', v_tasks);
end $$;

-- Undo within 24 hours. A task the student has started (any status but not_started, any
-- evidence, or sent for review) is kept and reported. Milestones the batch made go when empty.
create function public.undo_roadmap_assignment(p_assignment uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.roadmap_assignments%rowtype; v_kept jsonb; v_removed int; v_result jsonb;
begin
  select * into a from public.roadmap_assignments where id = p_assignment for update;
  if not found then raise exception 'That assignment is not available' using errcode = 'P0002'; end if;
  if a.undone_at is not null then raise exception 'That assignment was already undone' using errcode = '22023'; end if;
  if a.assigned_at < now() - interval '24 hours' then raise exception 'It is more than 24 hours since this was assigned' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('task_id', x.id, 'student_id', x.student_id, 'title', x.title, 'status', x.status) order by x.student_id, x.title), '[]'::jsonb)
    into v_kept from public.tasks x
    where x.assignment_id = a.id and (x.status <> 'not_started' or x.evidence_url is not null or x.pending_review_at is not null or x.confirmed_at is not null);
  with d as (
    delete from public.tasks x where x.assignment_id = a.id and x.status = 'not_started' and x.evidence_url is null and x.pending_review_at is null and x.confirmed_at is null
    returning 1
  ) select count(*) into v_removed from d;
  delete from public.roadmap_milestones m where m.assignment_id = a.id and not exists (select 1 from public.tasks x where x.milestone_id = m.id);
  v_result := jsonb_build_object('removed', v_removed, 'kept', v_kept);
  update public.roadmap_assignments set undone_at = now(), undone_by = auth.uid(), undo_result = v_result where id = a.id;
  return v_result;
end $$;
revoke execute on function public.assign_roadmap_template(uuid, uuid[], date, jsonb) from public, anon;
revoke execute on function public.undo_roadmap_assignment(uuid) from public, anon;
grant execute on function public.assign_roadmap_template(uuid, uuid[], date, jsonb) to authenticated;
grant execute on function public.undo_roadmap_assignment(uuid) to authenticated;
