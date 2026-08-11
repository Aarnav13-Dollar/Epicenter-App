-- Stage 11 Prompt 11.9: realistic 10-student demo dataset for walking a
-- prospective counsellor through a live demo of every stage of the
-- counselling process. Separate from packages/db/tests/seed_*.sql, which are
-- E2E test fixtures other stages' Playwright tests depend on — this script
-- does not touch them and is not a dependency of the test suite. Passwords:
-- 'Test-Passw0rd!'. Idempotent: safe to re-run against a clean demo project.
--
-- Roster:
--   5x Grade 11 — onboarding complete, roadmap just starting, no shortlist/
--     applications yet. 2 of the 5 (Sana, Rehan) get a summer-appropriate
--     roadmap (test prep, summer program research) instead of the standard
--     one — per Product Owner decision this is seeded task data only, not a
--     reusable "summer roadmap" template feature.
--   5x Grade 12, each a different phase:
--     - Ishaan, Priya: entering Grade 12 with a real mixed shortlist and one
--       application in progress, essay requirement mid-review.
--     - Vikram, Ananya: fully done applying — every application submitted,
--       every requirement confirmed complete.
--     - Tara: has a real offer (plus a submitted/awaiting-decision app and a
--       rejection, since not every real application ends in an offer).
--
-- Essay drafts: the Essay Review Panel (apps/web/components/counsellor/
-- essay-review-panel.tsx) is a deliberately ephemeral paste-in field with no
-- backing table — the counsellor pastes the draft fresh each time, nothing
-- persists. "Essay drafts in progress" is represented the way the rest of the
-- schema actually can: an application_requirements row of type 'essay' in
-- 'submitted_awaiting_confirmation' — the student has submitted a draft and
-- it's awaiting the counsellor's review, which is what a real in-progress
-- essay looks like from the data model's side.
--
-- No documents/Storage objects are seeded here — actual Storage objects can
-- only be written through the Storage API, not a SQL script (see
-- packages/db/tests/seed_documents_fixtures.sql's note on this), and
-- Prompt 11.9 doesn't ask for the Documents tab specifically.

-- ============================================================
-- Clean slate for this roster only
-- ============================================================

delete from auth.users where email like 'demo-g%@epicenter-test.dev';
delete from auth.users where email = 'demo-counsellor@epicenter-test.dev';

-- ============================================================
-- Counsellor + 10 students (auth.users + public.users via the trigger)
-- ============================================================

do $$
declare r record;
begin
  for r in
    select * from (values
      ('d0000000-0000-0000-0000-000000000000'::uuid, 'demo-counsellor@epicenter-test.dev', 'Nina Fraser', 'counsellor'),
      ('d1000000-0000-0000-0000-000000000001'::uuid, 'demo-g11-1@epicenter-test.dev', 'Arjun Mehta', 'student'),
      ('d1000000-0000-0000-0000-000000000002'::uuid, 'demo-g11-2@epicenter-test.dev', 'Diya Chatterjee', 'student'),
      ('d1000000-0000-0000-0000-000000000003'::uuid, 'demo-g11-3@epicenter-test.dev', 'Sana Verma', 'student'),
      ('d1000000-0000-0000-0000-000000000004'::uuid, 'demo-g11-4@epicenter-test.dev', 'Rehan Ali', 'student'),
      ('d1000000-0000-0000-0000-000000000005'::uuid, 'demo-g11-5@epicenter-test.dev', 'Kabir Nair', 'student'),
      ('d2000000-0000-0000-0000-000000000001'::uuid, 'demo-g12-1@epicenter-test.dev', 'Ishaan Kapoor', 'student'),
      ('d2000000-0000-0000-0000-000000000002'::uuid, 'demo-g12-2@epicenter-test.dev', 'Priya Desai', 'student'),
      ('d2000000-0000-0000-0000-000000000003'::uuid, 'demo-g12-3@epicenter-test.dev', 'Vikram Nair', 'student'),
      ('d2000000-0000-0000-0000-000000000004'::uuid, 'demo-g12-4@epicenter-test.dev', 'Ananya Rao', 'student'),
      ('d2000000-0000-0000-0000-000000000005'::uuid, 'demo-g12-5@epicenter-test.dev', 'Tara Bhatt', 'student')
    ) as t(id, email, full_name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated',
      r.email, extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(),
      now(), now(), '{"provider":"email","providers":["email"]}',
      jsonb_build_object('role', r.role, 'full_name', r.full_name), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (extensions.gen_random_uuid(), r.id, r.id::text,
      jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true),
      'email', now(), now(), now());
  end loop;
end $$;

-- ============================================================
-- Student profiles
-- ============================================================

insert into public.student_profiles
  (user_id, grade, subjects, age, intended_major, hobbies, extracurriculars,
   preferred_countries, career_interest, test_scores, onboarding_completed_at, onboarding_current_step)
values
  -- Grade 11, regular roadmap
  ('d1000000-0000-0000-0000-000000000001', 11,
   '["Language A: Literature SL","English B SL","Economics HL","Computer Science HL","Mathematics: Analysis and Approaches HL","Visual Arts SL"]'::jsonb, 16,
   'Computer Science', '["Chess","Competitive Programming"]'::jsonb,
   '[{"activity":"Coding Club","role":"Founder","duration":"1 yr"},{"activity":"Chess Team","role":"Member","duration":"2 yrs"}]'::jsonb,
   '["United States","Canada"]'::jsonb, 'Software engineering',
   '{"PSAT":1380}'::jsonb, now(), 7),
  ('d1000000-0000-0000-0000-000000000002', 11,
   '["Language A: Literature HL","French B SL","Psychology SL","Biology HL","Mathematics: Applications and Interpretation SL","Visual Arts HL"]'::jsonb, 16,
   'Biomedical Sciences', '["Painting","Volunteering"]'::jsonb,
   '[{"activity":"Hospital Volunteering","role":"Volunteer","duration":"1 yr"},{"activity":"Art Club","role":"Member","duration":"2 yrs"}]'::jsonb,
   '["United Kingdom","United States"]'::jsonb, 'Medicine',
   '{"PSAT":1340}'::jsonb, now(), 7),
  -- Grade 11, summer-appropriate roadmap
  ('d1000000-0000-0000-0000-000000000003', 11,
   '["Language A: Language and Literature SL","Spanish B SL","Business Management HL","Chemistry SL","Mathematics: Analysis and Approaches HL","Theatre HL"]'::jsonb, 17,
   'Business Administration', '["Debate","Theatre"]'::jsonb,
   '[{"activity":"Model UN","role":"Delegate","duration":"2 yrs"},{"activity":"School Play","role":"Lead Actor","duration":"1 yr"}]'::jsonb,
   '["United States","Singapore"]'::jsonb, 'Business / finance',
   '{"PSAT":1310}'::jsonb, now(), 7),
  ('d1000000-0000-0000-0000-000000000004', 11,
   '["Language A: Literature HL","English B SL","Geography SL","Physics HL","Mathematics: Analysis and Approaches HL","Design Technology SL"]'::jsonb, 16,
   'Mechanical Engineering', '["Robotics","Cycling"]'::jsonb,
   '[{"activity":"Robotics Club","role":"Engineer","duration":"2 yrs"}]'::jsonb,
   '["Canada","Germany"]'::jsonb, 'Engineering',
   '{"PSAT":1360}'::jsonb, now(), 7),
  -- Grade 11, regular roadmap
  ('d1000000-0000-0000-0000-000000000005', 11,
   '["Language A: Literature HL","Spanish B SL","History HL","Environmental Systems and Societies SL","Mathematics: Applications and Interpretation SL","Global Politics HL"]'::jsonb, 17,
   'Political Science', '["Debate","Journalism"]'::jsonb,
   '[{"activity":"Debate Team","role":"Captain","duration":"3 yrs"},{"activity":"School Newspaper","role":"Editor","duration":"1 yr"}]'::jsonb,
   '["United Kingdom","United States"]'::jsonb, 'Law / public policy',
   '{"PSAT":1400}'::jsonb, now(), 7),
  -- Grade 12, entering with shortlist + essay in progress
  ('d2000000-0000-0000-0000-000000000001', 12,
   '["Language A: Literature SL","English B SL","Economics SL","Computer Science HL","Mathematics: Analysis and Approaches HL","Physics HL"]'::jsonb, 17,
   'Computer Science', '["Competitive Programming","Chess"]'::jsonb,
   '[{"activity":"Coding Club","role":"President","duration":"2 yrs"},{"activity":"Regional Hackathon","role":"1st Place Team Lead","duration":"1 yr"}]'::jsonb,
   '["United States","Canada"]'::jsonb, 'Software engineering / AI',
   '{"SAT":1490,"ACT":33}'::jsonb, now(), 7),
  ('d2000000-0000-0000-0000-000000000002', 12,
   '["Language A: Literature HL","French B SL","Psychology HL","Biology HL","Chemistry SL","Mathematics: Applications and Interpretation SL"]'::jsonb, 17,
   'Biomedical Sciences', '["Volunteering","Piano"]'::jsonb,
   '[{"activity":"Hospital Volunteering","role":"Lead Volunteer","duration":"3 yrs"},{"activity":"Piano","role":"Grade 8 ABRSM","duration":"5 yrs"}]'::jsonb,
   '["United Kingdom","Canada"]'::jsonb, 'Medicine',
   '{"SAT":1460,"GPA":"3.9/4.0"}'::jsonb, now(), 7),
  -- Grade 12, fully done applying
  ('d2000000-0000-0000-0000-000000000003', 12,
   '["Language A: Language and Literature SL","Mandarin B SL","Economics HL","Business Management HL","Mathematics: Analysis and Approaches HL","Visual Arts SL"]'::jsonb, 18,
   'Economics', '["Investing Club","Basketball"]'::jsonb,
   '[{"activity":"Investment Club","role":"President","duration":"2 yrs"},{"activity":"Varsity Basketball","role":"Player","duration":"3 yrs"}]'::jsonb,
   '["United States","Hong Kong"]'::jsonb, 'Finance / economics',
   '{"SAT":1510,"ACT":34}'::jsonb, now(), 7),
  ('d2000000-0000-0000-0000-000000000004', 12,
   '["Language A: Literature HL","Spanish B SL","History HL","Global Politics SL","Mathematics: Applications and Interpretation SL","Philosophy HL"]'::jsonb, 18,
   'Political Science', '["Model UN","Debate"]'::jsonb,
   '[{"activity":"Model UN","role":"Secretary-General","duration":"3 yrs"},{"activity":"Debate Team","role":"Captain","duration":"4 yrs"}]'::jsonb,
   '["United States","United Kingdom"]'::jsonb, 'Law / international relations',
   '{"SAT":1470,"GPA":"3.8/4.0"}'::jsonb, now(), 7),
  -- Grade 12, has an offer
  ('d2000000-0000-0000-0000-000000000005', 12,
   '["Language A: Literature SL","English B SL","Visual Arts HL","Design Technology HL","Mathematics: Applications and Interpretation SL","Psychology HL"]'::jsonb, 18,
   'Architecture', '["Sketching","Photography"]'::jsonb,
   '[{"activity":"Art Portfolio","role":"Independent","duration":"3 yrs"},{"activity":"Yearbook Committee","role":"Design Lead","duration":"2 yrs"}]'::jsonb,
   '["United Kingdom","Italy"]'::jsonb, 'Architecture',
   '{"SAT":1420,"ACT":31}'::jsonb, now(), 7)
on conflict (user_id) do update set
  grade = excluded.grade, subjects = excluded.subjects, age = excluded.age,
  intended_major = excluded.intended_major, hobbies = excluded.hobbies,
  extracurriculars = excluded.extracurriculars, preferred_countries = excluded.preferred_countries,
  career_interest = excluded.career_interest, test_scores = excluded.test_scores,
  onboarding_completed_at = excluded.onboarding_completed_at,
  onboarding_current_step = excluded.onboarding_current_step;

-- ============================================================
-- Caseload — assigned_counsellor_id is the RLS source of truth
-- (counsels_student() reads it, not counsellor_caseloads), keep both in sync.
-- ============================================================

insert into public.counsellor_caseloads (counsellor_id, student_id)
select 'd0000000-0000-0000-0000-000000000000', s
from unnest(array[
  'd1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000002',
  'd1000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000004',
  'd1000000-0000-0000-0000-000000000005', 'd2000000-0000-0000-0000-000000000001',
  'd2000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-000000000003',
  'd2000000-0000-0000-0000-000000000004', 'd2000000-0000-0000-0000-000000000005'
]::uuid[]) as s
on conflict (counsellor_id, student_id) do nothing;

update public.student_profiles set assigned_counsellor_id = 'd0000000-0000-0000-0000-000000000000'
where user_id in (
  'd1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000002',
  'd1000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000004',
  'd1000000-0000-0000-0000-000000000005', 'd2000000-0000-0000-0000-000000000001',
  'd2000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-000000000003',
  'd2000000-0000-0000-0000-000000000004', 'd2000000-0000-0000-0000-000000000005'
);

-- ============================================================
-- Roadmap: milestones + tasks
-- ============================================================

delete from public.tasks where student_id::text like 'd%';
delete from public.roadmap_milestones where student_id::text like 'd%';

insert into public.roadmap_milestones (id, student_id, title) values
  ('d3000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'Grade 11 Foundations'),
  ('d3000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-000000000002', 'Grade 11 Foundations'),
  ('d3000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000003', 'Summer Prep'),
  ('d3000000-0000-0000-0000-000000000004', 'd1000000-0000-0000-0000-000000000004', 'Summer Prep'),
  ('d3000000-0000-0000-0000-000000000005', 'd1000000-0000-0000-0000-000000000005', 'Grade 11 Foundations'),
  ('d3000000-0000-0000-0000-000000000006', 'd2000000-0000-0000-0000-000000000001', 'Grade 12 Application Prep'),
  ('d3000000-0000-0000-0000-000000000007', 'd2000000-0000-0000-0000-000000000002', 'Grade 12 Application Prep'),
  ('d3000000-0000-0000-0000-000000000008', 'd2000000-0000-0000-0000-000000000003', 'Grade 12 Applications'),
  ('d3000000-0000-0000-0000-000000000009', 'd2000000-0000-0000-0000-000000000004', 'Grade 12 Applications'),
  ('d3000000-0000-0000-0000-000000000010', 'd2000000-0000-0000-0000-000000000005', 'Grade 12 Applications');

-- Grade 11 regular roadmap (Arjun, Diya, Kabir)
insert into public.tasks (milestone_id, student_id, title, category, assignee, status, confirmed_by, confirmed_at, due_date)
select m.id, m.student_id, t.title, t.category, 'student', t.status,
  case when t.status = 'complete' then 'd0000000-0000-0000-0000-000000000000'::uuid end,
  case when t.status = 'complete' then now() end,
  t.due_date
from (values
  ('d3000000-0000-0000-0000-000000000001'::uuid, 'd1000000-0000-0000-0000-000000000001'::uuid),
  ('d3000000-0000-0000-0000-000000000002'::uuid, 'd1000000-0000-0000-0000-000000000002'::uuid),
  ('d3000000-0000-0000-0000-000000000005'::uuid, 'd1000000-0000-0000-0000-000000000005'::uuid)
) as m(id, student_id)
cross join (values
  ('Meet your counsellor for an intro session', 'other', 'complete', null::date),
  ('Confirm your IB subject selections', 'academic', 'complete', null::date),
  ('Take the PSAT', 'testing', 'in_progress', '2026-10-14'::date),
  ('Start a college research wishlist', 'other', 'not_started', null::date)
) as t(title, category, status, due_date);

-- Grade 11 summer roadmap (Sana, Rehan) — seeded task data only, not a
-- reusable template (Product Owner decision, Prompt 11.9).
insert into public.tasks (milestone_id, student_id, title, category, assignee, status, due_date)
select m.id, m.student_id, t.title, t.category, 'student', t.status, t.due_date
from (values
  ('d3000000-0000-0000-0000-000000000003'::uuid, 'd1000000-0000-0000-0000-000000000003'::uuid),
  ('d3000000-0000-0000-0000-000000000004'::uuid, 'd1000000-0000-0000-0000-000000000004'::uuid)
) as m(id, student_id)
cross join (values
  ('Take a full-length SAT practice test', 'testing', 'in_progress', '2026-08-22'::date),
  ('Research 3 summer pre-college programs', 'other', 'not_started', null::date),
  ('Register for a summer enrichment program', 'documents_admin', 'not_started', '2026-09-01'::date)
) as t(title, category, status, due_date);

-- Grade 12 Group A (Ishaan, Priya) — entering with an application in progress.
insert into public.tasks (milestone_id, student_id, title, category, assignee, status, confirmed_by, confirmed_at, due_date)
select m.id, m.student_id, t.title, t.category, 'student', t.status,
  case when t.status = 'complete' then 'd0000000-0000-0000-0000-000000000000'::uuid end,
  case when t.status = 'complete' then now() end,
  t.due_date
from (values
  ('d3000000-0000-0000-0000-000000000006'::uuid, 'd2000000-0000-0000-0000-000000000001'::uuid),
  ('d3000000-0000-0000-0000-000000000007'::uuid, 'd2000000-0000-0000-0000-000000000002'::uuid)
) as m(id, student_id)
cross join (values
  ('Finalize college shortlist with counsellor', 'other', 'complete', null::date),
  ('Draft personal statement', 'essay', 'pending_review', '2026-09-15'::date),
  ('Request teacher recommendation letters', 'documents_admin', 'in_progress', '2026-09-30'::date),
  ('Register for October SAT', 'testing', 'not_started', '2026-10-04'::date)
) as t(title, category, status, due_date);

-- Grade 12 Groups B + C (Vikram, Ananya, Tara) — fully applied / decided.
insert into public.tasks (milestone_id, student_id, title, category, assignee, status, confirmed_by, confirmed_at)
select m.id, m.student_id, t.title, t.category, 'student', t.status,
  case when t.status = 'complete' then 'd0000000-0000-0000-0000-000000000000'::uuid end,
  case when t.status = 'complete' then now() end
from (values
  ('d3000000-0000-0000-0000-000000000008'::uuid, 'd2000000-0000-0000-0000-000000000003'::uuid),
  ('d3000000-0000-0000-0000-000000000009'::uuid, 'd2000000-0000-0000-0000-000000000004'::uuid),
  ('d3000000-0000-0000-0000-000000000010'::uuid, 'd2000000-0000-0000-0000-000000000005'::uuid)
) as m(id, student_id)
cross join (values
  ('Finalize college shortlist with counsellor', 'other', 'complete'),
  ('Submit all primary applications', 'documents_admin', 'complete'),
  ('Submit financial aid forms', 'documents_admin', 'complete'),
  ('Send thank-you notes to recommenders', 'other', 'in_progress')
) as t(title, category, status);

-- ============================================================
-- Shortlist (Grade 12 only)
-- ============================================================

delete from public.shortlist_entries where student_id::text like 'd2%';

insert into public.shortlist_entries (id, student_id, university_name, country, category, status, suggested_by) values
  -- Ishaan Kapoor (CS)
  ('d5000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 'Massachusetts Institute of Technology', 'United States', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000002', 'd2000000-0000-0000-0000-000000000001', 'Carnegie Mellon University', 'United States', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000003', 'd2000000-0000-0000-0000-000000000001', 'Georgia Institute of Technology', 'United States', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000004', 'd2000000-0000-0000-0000-000000000001', 'University of Illinois Urbana-Champaign', 'United States', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000005', 'd2000000-0000-0000-0000-000000000001', 'Purdue University', 'United States', 'safety', 'approved', 'counsellor'),
  -- Priya Desai (pre-med)
  ('d5000000-0000-0000-0000-000000000006', 'd2000000-0000-0000-0000-000000000002', 'University of Oxford', 'United Kingdom', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000007', 'd2000000-0000-0000-0000-000000000002', 'Imperial College London', 'United Kingdom', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000008', 'd2000000-0000-0000-0000-000000000002', 'University of Edinburgh', 'United Kingdom', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000009', 'd2000000-0000-0000-0000-000000000002', 'University of Bristol', 'United Kingdom', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000010', 'd2000000-0000-0000-0000-000000000002', 'University of Southampton', 'United Kingdom', 'safety', 'approved', 'counsellor'),
  -- Vikram Nair (business/econ)
  ('d5000000-0000-0000-0000-000000000011', 'd2000000-0000-0000-0000-000000000003', 'University of Pennsylvania', 'United States', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000012', 'd2000000-0000-0000-0000-000000000003', 'New York University', 'United States', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000013', 'd2000000-0000-0000-0000-000000000003', 'University of Toronto', 'Canada', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000014', 'd2000000-0000-0000-0000-000000000003', 'McGill University', 'Canada', 'safety', 'approved', 'counsellor'),
  -- Ananya Rao (pre-law/humanities)
  ('d5000000-0000-0000-0000-000000000015', 'd2000000-0000-0000-0000-000000000004', 'Georgetown University', 'United States', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000016', 'd2000000-0000-0000-0000-000000000004', 'London School of Economics and Political Science', 'United Kingdom', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000017', 'd2000000-0000-0000-0000-000000000004', 'University of Warwick', 'United Kingdom', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000018', 'd2000000-0000-0000-0000-000000000004', 'University of Nottingham', 'United Kingdom', 'safety', 'approved', 'counsellor'),
  -- Tara Bhatt (architecture)
  ('d5000000-0000-0000-0000-000000000019', 'd2000000-0000-0000-0000-000000000005', 'University College London', 'United Kingdom', 'reach', 'approved', 'student'),
  ('d5000000-0000-0000-0000-000000000020', 'd2000000-0000-0000-0000-000000000005', 'University of Manchester', 'United Kingdom', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000021', 'd2000000-0000-0000-0000-000000000005', 'University of Leeds', 'United Kingdom', 'target', 'approved', 'counsellor'),
  ('d5000000-0000-0000-0000-000000000022', 'd2000000-0000-0000-0000-000000000005', 'Cardiff University', 'United Kingdom', 'safety', 'approved', 'counsellor');

-- ============================================================
-- Applications + requirements
-- ============================================================

delete from public.applications where student_id::text like 'd2%';

-- Group A: one application each, still preparing, essay mid-review.
insert into public.applications (id, shortlist_entry_id, student_id, status) values
  ('d6000000-0000-0000-0000-000000000001', 'd5000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 'preparing'),
  ('d6000000-0000-0000-0000-000000000002', 'd5000000-0000-0000-0000-000000000006', 'd2000000-0000-0000-0000-000000000002', 'preparing');

insert into public.application_requirements (application_id, title, requirement_type, status, submitted_at) values
  ('d6000000-0000-0000-0000-000000000001', 'Personal Statement — Draft 1', 'essay', 'submitted_awaiting_confirmation', now()),
  ('d6000000-0000-0000-0000-000000000001', 'High School Transcript', 'transcript', 'awaiting_student', null),
  ('d6000000-0000-0000-0000-000000000001', 'Counsellor Recommendation', 'recommendation', 'awaiting_student', null),
  ('d6000000-0000-0000-0000-000000000002', 'Personal Statement — Draft 1', 'essay', 'submitted_awaiting_confirmation', now()),
  ('d6000000-0000-0000-0000-000000000002', 'High School Transcript', 'transcript', 'awaiting_student', null),
  ('d6000000-0000-0000-0000-000000000002', 'Counsellor Recommendation', 'recommendation', 'awaiting_student', null);

-- Group B: fully applied — every application submitted, every requirement complete.
insert into public.applications (id, shortlist_entry_id, student_id, status) values
  ('d6000000-0000-0000-0000-000000000003', 'd5000000-0000-0000-0000-000000000011', 'd2000000-0000-0000-0000-000000000003', 'submitted'),
  ('d6000000-0000-0000-0000-000000000004', 'd5000000-0000-0000-0000-000000000012', 'd2000000-0000-0000-0000-000000000003', 'submitted'),
  ('d6000000-0000-0000-0000-000000000005', 'd5000000-0000-0000-0000-000000000013', 'd2000000-0000-0000-0000-000000000003', 'submitted'),
  ('d6000000-0000-0000-0000-000000000006', 'd5000000-0000-0000-0000-000000000014', 'd2000000-0000-0000-0000-000000000003', 'submitted'),
  ('d6000000-0000-0000-0000-000000000007', 'd5000000-0000-0000-0000-000000000015', 'd2000000-0000-0000-0000-000000000004', 'submitted'),
  ('d6000000-0000-0000-0000-000000000008', 'd5000000-0000-0000-0000-000000000016', 'd2000000-0000-0000-0000-000000000004', 'submitted'),
  ('d6000000-0000-0000-0000-000000000009', 'd5000000-0000-0000-0000-000000000017', 'd2000000-0000-0000-0000-000000000004', 'submitted'),
  ('d6000000-0000-0000-0000-000000000010', 'd5000000-0000-0000-0000-000000000018', 'd2000000-0000-0000-0000-000000000004', 'submitted');

insert into public.application_requirements (application_id, title, requirement_type, status, submitted_at, confirmed_by, confirmed_at)
select a.id, r.title, r.requirement_type, 'complete', now() - interval '10 days',
  'd0000000-0000-0000-0000-000000000000', now() - interval '8 days'
from (values
  ('d6000000-0000-0000-0000-000000000003'::uuid), ('d6000000-0000-0000-0000-000000000004'::uuid),
  ('d6000000-0000-0000-0000-000000000005'::uuid), ('d6000000-0000-0000-0000-000000000006'::uuid),
  ('d6000000-0000-0000-0000-000000000007'::uuid), ('d6000000-0000-0000-0000-000000000008'::uuid),
  ('d6000000-0000-0000-0000-000000000009'::uuid), ('d6000000-0000-0000-0000-000000000010'::uuid)
) as a(id)
cross join (values
  ('Personal Statement', 'essay'), ('High School Transcript', 'transcript'), ('Counsellor Recommendation', 'recommendation')
) as r(title, requirement_type);

-- Group C (Tara): one offer, two awaiting decision, one rejection — a real
-- application cycle doesn't end in offers everywhere.
insert into public.applications (id, shortlist_entry_id, student_id, status, decision, offer_conditions, deposit_deadline) values
  ('d6000000-0000-0000-0000-000000000011', 'd5000000-0000-0000-0000-000000000020', 'd2000000-0000-0000-0000-000000000005', 'offer_received', null,
   'Conditional on achieving 34 points in the IB Diploma, with 6 in Higher Level Visual Arts.', '2027-05-01'),
  ('d6000000-0000-0000-0000-000000000012', 'd5000000-0000-0000-0000-000000000021', 'd2000000-0000-0000-0000-000000000005', 'submitted', null, null, null),
  ('d6000000-0000-0000-0000-000000000013', 'd5000000-0000-0000-0000-000000000022', 'd2000000-0000-0000-0000-000000000005', 'submitted', null, null, null),
  ('d6000000-0000-0000-0000-000000000014', 'd5000000-0000-0000-0000-000000000019', 'd2000000-0000-0000-0000-000000000005', 'rejected', null, null, null);

insert into public.application_requirements (application_id, title, requirement_type, status, submitted_at, confirmed_by, confirmed_at)
select a.id, r.title, r.requirement_type, 'complete', now() - interval '20 days',
  'd0000000-0000-0000-0000-000000000000', now() - interval '18 days'
from (values
  ('d6000000-0000-0000-0000-000000000011'::uuid), ('d6000000-0000-0000-0000-000000000012'::uuid),
  ('d6000000-0000-0000-0000-000000000013'::uuid), ('d6000000-0000-0000-0000-000000000014'::uuid)
) as a(id)
cross join (values
  ('Portfolio', 'other'), ('High School Transcript', 'transcript'), ('Counsellor Recommendation', 'recommendation')
) as r(title, requirement_type);

-- ============================================================
-- Notes (Grade 12 only) — a shared note per student, plus a private note for
-- two of them to demonstrate the private/shared boundary in real demo data.
-- ============================================================

delete from public.notes where student_id::text like 'd2%';

insert into public.notes (student_id, author_id, visibility, type, final_text) values
  ('d2000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000000', 'shared', 'meeting',
   'Reviewed Ishaan''s shortlist together — MIT and CMU are ambitious but justified given his hackathon win. Agreed he''ll get a first draft of his personal statement to me by mid-September.'),
  ('d2000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000000', 'private', 'meeting',
   'Parents are pushing hard for MIT specifically — worth watching his stress levels over the next few months, he seemed a little overwhelmed today.'),
  ('d2000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000000', 'shared', 'meeting',
   'Priya''s Oxford and Imperial applications both need the UK-specific personal statement format — walked her through the differences from the US essay she''d drafted first.'),
  ('d2000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000000', 'shared', 'meeting',
   'All four of Vikram''s applications are in. Recommendation letters and transcripts confirmed on our end — just waiting on decisions now.'),
  ('d2000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000000', 'private', 'meeting',
   'Vikram mentioned he''s anxious about the Penn decision specifically since two friends from his year already got rejected there. Keep an eye out closer to release dates.'),
  ('d2000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000000', 'shared', 'meeting',
   'Ananya''s Georgetown and LSE applications are both in with strong recommendation letters from her Model UN advisor. Confident in this shortlist.'),
  ('d2000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000000', 'shared', 'meeting',
   'Great news — Tara has a conditional offer from Manchester. Talked through the 34-point condition and she''s on track based on her predicted grades. Still waiting on Leeds and Cardiff; UCL came back as a rejection, which she took better than expected given how competitive that portfolio review is.');
