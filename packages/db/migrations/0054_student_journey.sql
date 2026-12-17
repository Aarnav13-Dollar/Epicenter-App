-- Stage 16, item 7: the read-only "Journey" view. One call returns every school
-- year the student was enrolled in, Grade 9 → 12, with what happened in it.
-- SECURITY INVOKER: every row is read through the caller's own RLS, so a
-- student sees only their own journey and a counsellor only their caseload.
-- Rows written before a year was recorded (academic_year_id null) are counted
-- under the current year.
create or replace function public.student_journey(target uuid) returns jsonb
  language sql stable security invoker set search_path = '' as $$
  with yrs as (
    select e.academic_year_id id, y.label, y.start_date, y.end_date, y.is_current, e.grade, e.section, e.status,
           coalesce(c.full_name, c.email) counsellor
    from public.student_enrolments e
    join public.academic_years y on y.id = e.academic_year_id
    left join public.users c on c.id = e.counsellor_id
    where e.student_id = target
  ), cur as (select public.current_academic_year_id() id)
  select coalesce(jsonb_agg(jsonb_build_object(
    'year_id', yrs.id, 'label', yrs.label, 'grade', yrs.grade, 'section', yrs.section, 'status', yrs.status,
    'is_current', yrs.is_current, 'counsellor', yrs.counsellor, 'start_date', yrs.start_date, 'end_date', yrs.end_date,
    'milestones', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title,
        'done', (select count(*) from public.tasks t where t.milestone_id = m.id and t.status = 'complete'),
        'total', (select count(*) from public.tasks t where t.milestone_id = m.id)) order by m.title), '[]')
      from public.roadmap_milestones m where m.student_id = target and coalesce(m.academic_year_id, (select id from cur)) = yrs.id),
    'completed', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'category', t.category, 'confirmed_at', t.confirmed_at) order by t.confirmed_at desc nulls last), '[]')
      from public.tasks t where t.student_id = target and t.status = 'complete' and coalesce(t.academic_year_id, (select id from cur)) = yrs.id),
    'activities', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'role', a.role, 'kind', a.kind) order by a.created_at), '[]')
      from public.student_activities a where a.student_id = target and not a.hidden_by_student and coalesce(a.academic_year_id, (select id from cur)) = yrs.id),
    'achievements', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'level', a.level, 'achieved_on', a.achieved_on) order by a.achieved_on desc nulls last), '[]')
      from public.achievements a where a.student_id = target and coalesce(a.academic_year_id, (select id from cur)) = yrs.id),
    'grades', (select coalesce(jsonb_agg(jsonb_build_object('subject', g.subject, 'level', g.level, 'term', g.term, 'grade', g.grade, 'source', g.source) order by g.subject, g.term), '[]')
      from public.student_grades g where g.student_id = target and coalesce(g.academic_year_id, (select id from cur)) = yrs.id)
  ) order by yrs.grade, yrs.start_date), '[]')
  from yrs;
$$;
revoke execute on function public.student_journey(uuid) from public, anon;
grant execute on function public.student_journey(uuid) to authenticated;

-- Stage 16: the four new AI features are added here once, so the six parallel
-- branches never recreate this CHECK against each other. Every existing value stays valid.
alter table public.ai_action_log drop constraint ai_action_log_feature_check;
alter table public.ai_action_log add constraint ai_action_log_feature_check check (feature in (
  'clean_up', 'nudge', 'digest', 'risk_flag', 'reassignment_snapshot', 'stalled_alert', 'essay_feedback', 'checklist_extraction',
  'meeting_prep', 'onboarding_extraction', 'university_recommendation', 'meeting_transcription', 'student_compass',
  'opportunity_discovery', 'profile_plan', 'monthly_report', 'roadmap_generation',
  'transcript_extraction', 'student_chat', 'roadmap_request', 'parent_report'));

-- Trigger functions are never called directly; nobody needs EXECUTE (Phase 2 advisor pass).
revoke execute on function public.default_academic_year(), public.report_academic_year(), public.sync_current_enrolment(), public.touch_updated_at() from public, anon, authenticated;
