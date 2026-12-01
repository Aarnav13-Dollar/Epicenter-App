-- Stage 15 A5: approved, dated copies of the Profile Plan. Staff approve; nobody
-- can change or delete a version afterwards. The snapshot holds only what the
-- student may see. No parent policy.
create table public.profile_plan_versions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  term text not null, snapshot jsonb not null, content_hash text not null,
  approved_by uuid references public.users (id) on delete set null, approved_at timestamptz not null default now()
);
create index on public.profile_plan_versions (student_id, approved_at desc);
create index on public.profile_plan_versions (approved_by);
alter table public.profile_plan_versions enable row level security;
create policy ppv_select on public.profile_plan_versions for select to authenticated
  using (student_id = (select auth.uid()) or student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy ppv_insert on public.profile_plan_versions for insert to authenticated
  with check ((student_id in (select public.my_caseload_ids()) or (select public.is_head())) and approved_by = (select auth.uid()));
create or replace function public.stamp_plan_version() returns trigger language plpgsql set search_path = '' as $$
begin new.approved_at := now(); return new; end;
$$;
create trigger stamp_plan_version before insert on public.profile_plan_versions for each row execute function public.stamp_plan_version();
revoke execute on function public.stamp_plan_version() from public, anon, authenticated;
