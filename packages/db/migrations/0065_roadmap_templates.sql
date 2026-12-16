-- Stage 16 Agent C (item 6): roadmap templates, shared across the counselling team.
-- Content is JSON: {"milestones":[{"title","tasks":[{"title","category","offset_days","description"}]}]}.
-- offset_days counts from the assignment date; null means "no due date".
-- Every counsellor and the head read them; a counsellor edits their own; the head edits or archives any.
-- Nothing is ever deleted: archived_at hides a template from the picker and keeps old assignments' links.
create table public.roadmap_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 2 and 120),
  description text check (length(description) <= 600),
  content jsonb not null default '{"milestones":[]}' check (jsonb_typeof(content -> 'milestones') = 'array' and pg_column_size(content) < 65536),
  source_student_id uuid references public.users (id) on delete set null,
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_by uuid references public.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index on public.roadmap_templates (created_by);
create index on public.roadmap_templates (updated_by);
create index on public.roadmap_templates (source_student_id);
alter table public.roadmap_templates enable row level security;
create policy rt_select on public.roadmap_templates for select to authenticated
  using ((select public.my_role()) in ('counsellor', 'head_of_counselling'));
create policy rt_insert on public.roadmap_templates for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.my_role()) in ('counsellor', 'head_of_counselling') and archived_at is null);
create policy rt_update on public.roadmap_templates for update to authenticated
  using ((created_by = (select auth.uid()) and (select public.my_role()) = 'counsellor') or (select public.is_head()))
  with check ((created_by = (select auth.uid()) and (select public.my_role()) = 'counsellor') or (select public.is_head()));
