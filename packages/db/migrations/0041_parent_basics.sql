-- Stage 15 C: parents get the basics only. family_view() stops returning the plan,
-- deadlines, shortlist, applications and monthly reports, and returns the profile,
-- shared reports and, once the counsellor releases it to the family, the Compass.
create or replace function public.family_view(target uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare r jsonb; rel jsonb;
begin
  if not (public.parent_can_view(target) or (auth.uid() = target and public.my_role() = 'student')) then return null; end if;
  -- The newest release, and only if that one was released to the family.
  select c.content into rel from (select content, family_released from public.compass_releases where student_id = target order by version desc limit 1) c where c.family_released;
  select jsonb_build_object(
    'student', (select jsonb_build_object('name', u.full_name, 'grade', p.grade, 'major', p.intended_major) from public.users u join public.student_profiles p on p.user_id = u.id where u.id = target),
    'profile', (select jsonb_build_object('subjects', p.subjects, 'predicted', p.predicted_grades, 'scores', p.test_scores,
        'activities', coalesce((select jsonb_agg(jsonb_build_object('activity', a ->> 'activity', 'role', a ->> 'role', 'duration', a ->> 'duration')) from jsonb_array_elements(p.extracurriculars) a), '[]')) from public.student_profiles p where p.user_id = target),
    'achievements', coalesce((select jsonb_agg(jsonb_build_object('title', a.title, 'level', a.level, 'date', a.achieved_on, 'description', a.description) order by a.achieved_on desc nulls last, a.title) from public.achievements a where a.student_id = target), '[]'),
    -- Scores follow the same release. Interests and reasoning only: no trait is ever shown to a parent.
    'assessments', case when rel is null then null else coalesce((select jsonb_object_agg(x.assessment_key, x.scores) from (select distinct on (ar.assessment_key) ar.assessment_key, ar.scores from public.assessment_results ar where ar.student_id = target and ar.assessment_key in ('interests', 'reasoning') order by ar.assessment_key, ar.created_at desc) x), '{}') end,
    'portrait', case when rel is null then null else coalesce((select jsonb_agg(jsonb_build_object('id', s ->> 'id', 'part', s ->> 'part', 'kind', s ->> 'kind', 'text', s ->> 'text')) from jsonb_array_elements(coalesce(rel -> 'familyPortrait', '[]')) s), '[]') end,
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'text', n.final_text, 'ai_cleaned', n.ai_cleaned, 'created_at', n.created_at) order by n.created_at desc) from public.notes n where n.student_id = target and n.visibility = 'family'), '[]'),
    'meetings', coalesce((select jsonb_agg(jsonb_build_object('starts_at', e.starts_at) order by e.starts_at) from (select * from public.calendar_events e where e.student_id = target and e.starts_at >= now() order by e.starts_at limit 3) e), '[]'),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'path', d.storage_path, 'uploaded_at', d.uploaded_at) order by d.uploaded_at desc) from public.documents d where d.owner_id = target and d.family_shared and split_part(d.storage_path, '/', 1) = target::text), '[]'),
    'school_reports', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'kind', s.kind, 'year', s.academic_year, 'version', s.version, 'path', s.storage_path) order by s.uploaded_at desc) from public.student_reports s where s.student_id = target and s.shared_with_family), '[]')
  ) into r;
  return r;
end;
$$;
drop trigger if exists notify_parents_report on public.monthly_reports;
drop function if exists public.notify_parents_report();
drop function if exists public.parent_deadline_notices(uuid);
drop function if exists public.family_reasons(jsonb);

-- What a parent sees has changed, so they are asked again.
update public.consent_texts set active = false where active;
insert into public.consent_texts (version, active, body) values ('2026-12-v1', true, E'What Epicenter stores\nYour child''s school profile, subjects and grades, activities and achievements, assessment answers and results, answers about the university life they want, university shortlist and applications, documents and school reports, tasks and deadlines, and notes from counselling meetings.\n\nWho sees what\nYour child sees their own information. Their counsellor and the Head of Counselling see it so they can advise. You see the basics: grade, subjects, predicted grades, test scores, intended major, activities and achievements, upcoming meetings, notes marked for family, and any school report or document that has been shared with you. A description of your child and their assessment scores appear only once the counsellor releases them to you. You do not see counsellor-only notes, notes shared only with your child, what your child wrote in their own words, their plan, shortlist or applications, or essays unless your child shares them.\n\nHow AI is used\nEpicenter uses Google Gemini to help draft summaries and explanations. A counsellor reviews drafts before they are shared. AI does not decide anything about your child, and it never writes their essays or papers. Epicenter''s policy is to process children''s information only on Gemini''s paid service, under which Google does not use it to train its models.\n\nYour choices\nYou can withdraw this agreement at any time from your dashboard. You will then no longer see your child''s information here. To ask for information to be corrected or erased, contact the school''s counselling office.');
