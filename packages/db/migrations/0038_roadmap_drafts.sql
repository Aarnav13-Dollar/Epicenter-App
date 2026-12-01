-- Stage 15 B6: AI roadmap drafts. Staff only: a draft may rest on counsellor-only
-- notes, so a student has no policy here and sees only the tasks that are approved.
create table public.roadmap_drafts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users (id) on delete cascade,
  request text not null check (length(request) <= 500), draft jsonb not null, ai_used boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'approved', 'discarded')),
  created_by uuid references public.users (id) on delete set null, created_at timestamptz not null default now(),
  decided_by uuid references public.users (id) on delete set null, decided_at timestamptz
);
create index on public.roadmap_drafts (student_id, created_at desc);
create index on public.roadmap_drafts (created_by);
create index on public.roadmap_drafts (decided_by);
alter table public.roadmap_drafts enable row level security;
create policy rd_select on public.roadmap_drafts for select to authenticated using (student_id in (select public.my_caseload_ids()) or (select public.is_head()));
create policy rd_insert on public.roadmap_drafts for insert to authenticated with check ((student_id in (select public.my_caseload_ids()) or (select public.is_head())) and created_by = (select auth.uid()) and status = 'draft');
create policy rd_update on public.roadmap_drafts for update to authenticated using (student_id in (select public.my_caseload_ids()) or (select public.is_head())) with check (student_id in (select public.my_caseload_ids()) or (select public.is_head()));
alter table public.ai_action_log drop constraint ai_action_log_feature_check;
alter table public.ai_action_log add constraint ai_action_log_feature_check check (feature in (
  'clean_up', 'nudge', 'digest', 'risk_flag', 'reassignment_snapshot', 'stalled_alert', 'essay_feedback', 'checklist_extraction', 'meeting_prep',
  'onboarding_extraction', 'university_recommendation', 'meeting_transcription', 'student_compass', 'opportunity_discovery', 'profile_plan', 'monthly_report', 'roadmap_generation'));
