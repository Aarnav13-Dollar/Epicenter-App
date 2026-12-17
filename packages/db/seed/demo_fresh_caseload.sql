-- Fresh demo caseload — one counsellor, three students, Indus International
-- School Bangalore (IB Diploma), as of 23 November 2026.
--
-- PURPOSE
--   A clean, self-contained demo dataset: Lakshmi Venkataraman plus exactly
--   three students, who are the ONLY students on her caseload. Separate from
--   both packages/db/tests/seed_*.sql (E2E fixtures other stages' Playwright
--   specs depend on) and packages/db/seed/demo_seed.sql (the Stage 11
--   ten-student dataset). This script touches neither: everything it creates
--   is scoped to the @indusdemo.test email domain and the e0000000-… UUID
--   range, and its clean-up only deletes inside that scope.
--
-- IDEMPOTENT
--   Safe to re-run. Deleting the auth users cascades through public.users to
--   every child row, so a re-run rebuilds the whole caseload from scratch.
--
-- PASSWORDS ARE NOT IN THIS FILE
--   Four settings must be provided by the caller, in the same session:
--     select set_config('demo.pw_counsellor', '<password>', false);
--     select set_config('demo.pw_student_a',  '<password>', false);
--     select set_config('demo.pw_student_b',  '<password>', false);
--     select set_config('demo.pw_student_c',  '<password>', false);
--   The script raises if any is missing, so it can never silently create
--   accounts with an empty or default password.
--
-- EMAIL DOMAIN
--   @indusdemo.test — .test is reserved by RFC 2606 and can never be a real
--   registered domain, so these addresses cannot collide with anything real.
--
-- NO FAKED AI
--   Deliberately seeds no AI output at all: ai_cleaned is false on every note,
--   ai_extracted false on every requirement, and nothing is written to
--   ai_action_log, student_signals, risk_flags, stalled_task_alerts or
--   reassignment_snapshots. The .ai-badge therefore appears nowhere in this
--   data, and every AI feature runs live during the demo. Note the knock-on:
--   the category-aware nudge reads student_signals, which only fills in after
--   a note is saved with AI clean-up, so it starts empty by design.
--
-- NO DANGLING STORAGE REFERENCES
--   tasks.evidence_url and the documents table are left empty on purpose. A
--   Storage object cannot be created from SQL (same constraint noted in
--   packages/db/tests/seed_documents_fixtures.sql), and a row pointing at a
--   missing object renders as a broken thumbnail. Evidence is represented by
--   evidence_comment instead; real files are uploaded through the Storage API
--   as a separate step after this script runs.
--
-- TICK-THEN-CONFIRM INTEGRITY (CLAUDE.md §4)
--   Every 'complete' task carries pending_review_at < confirmed_at and a real
--   confirmed_by; every 'pending_review' task has pending_review_at set and
--   confirmed_by null. Same for application_requirements. Nothing jumps
--   straight to complete.

-- ============================================================
-- 0. Required passwords
-- ============================================================

do $$
declare
  missing text[] := '{}';
  k text;
begin
  foreach k in array array['demo.pw_counsellor','demo.pw_student_a','demo.pw_student_b','demo.pw_student_c'] loop
    if coalesce(current_setting(k, true), '') = '' then
      missing := missing || k;
    end if;
  end loop;
  if array_length(missing, 1) is not null then
    raise exception 'Missing required password settings: %. See the header of this file.', array_to_string(missing, ', ');
  end if;
end $$;

-- ============================================================
-- 1. Every university referenced below must already exist in
--    public.universities (migrations 0014/0015), so the names match the
--    combobox exactly and country comes from the real dataset.
-- ============================================================

do $$
declare missing text;
begin
  select string_agg(n, ', ') into missing
  from unnest(array[
    'London School of Economics and Political Science',
    'The University of Warwick',
    'University of Edinburgh',
    'University of Michigan - Ann Arbor',
    'Boston University',
    'National University of Singapore',
    'Imperial College London',
    'UCL',
    'The University of Manchester',
    'University of Bristol',
    'Johns Hopkins University',
    'Washington University in St. Louis',
    'Emory University',
    'University of Cambridge',
    'Georgia Institute of Technology',
    'University of Illinois Urbana-Champaign',
    'Purdue University',
    'Carnegie Mellon University'
  ]) as n
  where not exists (select 1 from public.universities u where u.name = n);
  if missing is not null then
    raise exception 'These universities are not in public.universities: %. Apply migrations 0014/0015 first.', missing;
  end if;
end $$;

-- ============================================================
-- 2. Clean slate — this caseload only
-- ============================================================

delete from auth.users where email like '%@indusdemo.test';

-- ============================================================
-- 3. Accounts (auth.users + auth.identities; the on_auth_user_created
--    trigger populates public.users with role + full_name)
-- ============================================================

do $$
declare r record;
begin
  for r in
    select * from (values
      ('e0000000-0000-0000-0000-000000000001'::uuid, 'l.venkataraman@indusdemo.test',      'Lakshmi Venkataraman', 'counsellor', current_setting('demo.pw_counsellor')),
      ('e0000000-0000-0000-0000-00000000000a'::uuid, 'aniruddh.kulkarni@indusdemo.test',   'Aniruddh Kulkarni',    'student',    current_setting('demo.pw_student_a')),
      ('e0000000-0000-0000-0000-00000000000b'::uuid, 'saanvi.krishnamurthy@indusdemo.test','Saanvi Krishnamurthy', 'student',    current_setting('demo.pw_student_b')),
      ('e0000000-0000-0000-0000-00000000000c'::uuid, 'dhruv.nambiar@indusdemo.test',       'Dhruv Nambiar',        'student',    current_setting('demo.pw_student_c'))
    ) as t(id, email, full_name, role, pw)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated',
      r.email, extensions.crypt(r.pw, extensions.gen_salt('bf')), now(),
      now(), now(), '{"provider":"email","providers":["email"]}',
      jsonb_build_object('role', r.role, 'full_name', r.full_name), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      extensions.gen_random_uuid(), r.id, r.id::text,
      jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end $$;

-- ============================================================
-- 4. Student profiles
--
--    Subject strings must match apps/web/lib/ib-subjects.ts exactly
--    ("<Subject> HL|SL"), or the IB subject-group selector on My Profile
--    cannot parse them back. Each combination below is a legal IB Diploma
--    set: three HL, three SL, one subject from groups 1-5, with the sixth
--    taken as a second group 3/4 subject in place of an arts subject.
-- ============================================================

insert into public.student_profiles
  (user_id, grade, subjects, age, intended_major, hobbies, extracurriculars,
   preferred_countries, career_interest, test_scores,
   assigned_counsellor_id, onboarding_completed_at, onboarding_current_step)
values
  -- Aniruddh Kulkarni — Grade 11, right at the start of the process.
  ('e0000000-0000-0000-0000-00000000000a', 11,
   '["Language A: Language and Literature SL","French ab initio SL","Economics HL","History HL","Mathematics: Analysis and Approaches HL","Environmental Systems and Societies SL"]'::jsonb,
   16, 'Economics',
   '["Debate","Basketball","Carnatic violin"]'::jsonb,
   '[{"activity":"Bangalore Youth Model UN","role":"Delegate","duration":"2 yrs"},
     {"activity":"Varsity basketball","role":"Shooting guard","duration":"2 yrs"},
     {"activity":"Weekend maths tutoring at a Whitefield government school (CAS)","role":"Volunteer tutor","duration":"1 yr"}]'::jsonb,
   '["United Kingdom","United States","Singapore"]'::jsonb,
   'Public policy / economic research',
   '{"PSAT":1380}'::jsonb,
   'e0000000-0000-0000-0000-000000000001', '2026-09-20 11:40+05:30', 7),

  -- Saanvi Krishnamurthy — Grade 12, UCAS submitted, US applications in flight.
  ('e0000000-0000-0000-0000-00000000000b', 12,
   '["Language A: Language and Literature SL","Spanish ab initio SL","Psychology SL","Biology HL","Chemistry HL","Mathematics: Analysis and Approaches HL"]'::jsonb,
   17, 'Biochemistry',
   '["Bharatanatyam","Baking","Science journalism"]'::jsonb,
   '[{"activity":"NCBS Bangalore summer research attachment","role":"Student intern","duration":"6 weeks"},
     {"activity":"Bharatanatyam (Kalakshetra syllabus)","role":"Arangetram completed 2025","duration":"9 yrs"},
     {"activity":"School science magazine Helix","role":"Editor","duration":"2 yrs"}]'::jsonb,
   '["United Kingdom","United States"]'::jsonb,
   'Biomedical research',
   '{"SAT":1520,"IB Predicted":41}'::jsonb,
   'e0000000-0000-0000-0000-000000000001', '2026-08-10 09:15+05:30', 7),

  -- Dhruv Nambiar — Grade 12, everything submitted, waiting on decisions.
  ('e0000000-0000-0000-0000-00000000000c', 12,
   '["Language A: Language and Literature SL","French ab initio SL","Economics SL","Physics HL","Computer Science HL","Mathematics: Analysis and Approaches HL"]'::jsonb,
   18, 'Computer Science',
   '["Competitive programming","Football","Linux tinkering"]'::jsonb,
   '[{"activity":"Regional collegiate-style programming contest","role":"Team captain, 3rd place South Zone 2026","duration":"2 yrs"},
     {"activity":"Indus Robotics (FTC)","role":"Software lead","duration":"3 yrs"},
     {"activity":"Open-source contributor, Python tooling","role":"Contributor, 40+ merged pull requests","duration":"2 yrs"}]'::jsonb,
   '["United Kingdom","United States"]'::jsonb,
   'Software engineering / systems research',
   '{"SAT":1560,"IB Predicted":43}'::jsonb,
   'e0000000-0000-0000-0000-000000000001', '2026-08-08 10:05+05:30', 7);

-- ============================================================
-- 5. Caseload
--
--    assigned_counsellor_id on student_profiles is what RLS actually reads
--    (public.counsels_student); counsellor_caseloads is the Team-view
--    source. Both are set, and nothing else is on this counsellor's list.
-- ============================================================

insert into public.counsellor_caseloads (counsellor_id, student_id, assigned_at) values
  ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', '2026-09-18 09:00+05:30'),
  ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000b', '2026-08-05 09:00+05:30'),
  ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000c', '2026-08-05 09:00+05:30');

-- ============================================================
-- 6. Shortlist priorities worksheet
-- ============================================================

insert into public.student_priorities (student_id, top_priority, location_pref, financial_aid_needed, culture_pref) values
  ('e0000000-0000-0000-0000-00000000000a',
   'An economics course with real quantitative depth, not just essays',
   'A big city — I want somewhere I can actually get internships', true,
   'Collaborative and busy, lots of societies, not cut-throat'),
  ('e0000000-0000-0000-0000-00000000000b',
   'Lab time from first year, not just third year',
   'UK first; US only if the financial aid works out', true,
   'Research-heavy with a small cohort'),
  ('e0000000-0000-0000-0000-00000000000c',
   'Theory-strong computer science with systems options later on',
   'Either country — honestly it comes down to funding', true,
   'Competitive but collegial');

-- ============================================================
-- 7. Shortlists
--
--    university_name and country are taken from public.universities by join,
--    so every row matches the combobox dataset exactly. Deadlines follow the
--    real cycle each student is in: Aniruddh is Grade 11 (2028 entry), Saanvi
--    and Dhruv are Grade 12 (2027 entry).
-- ============================================================

insert into public.shortlist_entries
  (id, student_id, university_name, course, country, deadline, category, status, suggested_by, student_note)
select v.id::uuid, v.student_id::uuid, u.name, v.course, u.country, v.deadline::date,
       v.category, v.status, v.suggested_by, v.student_note
from (values
  -- Aniruddh — an early exploratory list. Lakshmi has categorised the two she
  -- has a real view on; the rest are still just on the table for discussion.
  ('e5000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a','London School of Economics and Political Science','Economics','2028-01-14','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000aa02','e0000000-0000-0000-0000-00000000000a','The University of Warwick','Economics','2028-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000aa03','e0000000-0000-0000-0000-00000000000a','University of Edinburgh','Economics','2028-01-14',null,'suggested','counsellor',null),
  ('e5000000-0000-0000-0000-00000000aa04','e0000000-0000-0000-0000-00000000000a','University of Michigan - Ann Arbor','Economics','2028-02-01',null,'suggested','counsellor',null),
  ('e5000000-0000-0000-0000-00000000aa05','e0000000-0000-0000-0000-00000000000a','Boston University','Economics','2028-01-04',null,'suggested','counsellor',null),
  ('e5000000-0000-0000-0000-00000000aa06','e0000000-0000-0000-0000-00000000000a','National University of Singapore','Economics','2028-03-31',null,'awaiting_review','student',
   'My cousin is at NUS and says the econ course is really quantitative. It is also much closer to home, which my parents would prefer.'),

  -- Saanvi — list finalised before the UCAS submission in October.
  ('e5000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b','Imperial College London','Biochemistry','2027-01-14','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b','UCL','Biochemistry','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb03','e0000000-0000-0000-0000-00000000000b','University of Edinburgh','Biological Sciences','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb04','e0000000-0000-0000-0000-00000000000b','The University of Manchester','Biochemistry','2027-01-14','safety','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb05','e0000000-0000-0000-0000-00000000000b','University of Bristol','Biochemistry','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb06','e0000000-0000-0000-0000-00000000000b','Johns Hopkins University','Molecular and Cellular Biology','2027-01-03','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb07','e0000000-0000-0000-0000-00000000000b','Washington University in St. Louis','Biochemistry','2027-01-02','reach','approved','student',
   'I read about their Beyond Boundaries programme and it looks like exactly the kind of cross-disciplinary start I want.'),
  ('e5000000-0000-0000-0000-00000000bb08','e0000000-0000-0000-0000-00000000000b','University of Michigan - Ann Arbor','Biochemistry','2027-02-01','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000bb09','e0000000-0000-0000-0000-00000000000b','Emory University','Chemistry','2027-01-01','target','approved','counsellor',null),

  -- Dhruv — list closed in September, everything now submitted.
  ('e5000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c','University of Cambridge','Computer Science','2026-10-15','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c','Imperial College London','Computing','2027-01-14','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc03','e0000000-0000-0000-0000-00000000000c','UCL','Computer Science','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc04','e0000000-0000-0000-0000-00000000000c','University of Edinburgh','Computer Science','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc05','e0000000-0000-0000-0000-00000000000c','The University of Warwick','Computer Science','2027-01-14','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc06','e0000000-0000-0000-0000-00000000000c','Carnegie Mellon University','Computer Science','2026-11-01','reach','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc07','e0000000-0000-0000-0000-00000000000c','University of Michigan - Ann Arbor','Computer Science','2026-11-01','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc08','e0000000-0000-0000-0000-00000000000c','Georgia Institute of Technology','Computer Science','2027-01-04','target','approved','counsellor',null),
  ('e5000000-0000-0000-0000-00000000cc09','e0000000-0000-0000-0000-00000000000c','University of Illinois Urbana-Champaign','Computer Science','2027-01-05','target','approved','student',
   'Their systems research comes up constantly when I read about operating systems. I would really like to keep it on the list.'),
  ('e5000000-0000-0000-0000-00000000cc10','e0000000-0000-0000-0000-00000000000c','Purdue University','Computer Science','2027-01-15','safety','approved','counsellor',null)
) as v(id, student_id, uni, course, deadline, category, status, suggested_by, student_note)
join public.universities u on u.name = v.uni;

-- ============================================================
-- 8. Applications
--
--    Aniruddh has none — he is Grade 11 and nothing has been converted yet.
--    Saanvi: the five UCAS choices are submitted; the four US Regular
--    Decision applications are still being prepared for the January
--    deadlines. Dhruv: everything submitted, with a Cambridge interview
--    invitation and one real UK conditional offer already in.
-- ============================================================

insert into public.applications (id, shortlist_entry_id, student_id, status, decision, offer_conditions, deposit_deadline) values
  -- Saanvi — UCAS, submitted together on 12 October 2026.
  ('e6000000-0000-0000-0000-00000000bb01','e5000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb02','e5000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb03','e5000000-0000-0000-0000-00000000bb03','e0000000-0000-0000-0000-00000000000b','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb04','e5000000-0000-0000-0000-00000000bb04','e0000000-0000-0000-0000-00000000000b','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb05','e5000000-0000-0000-0000-00000000bb05','e0000000-0000-0000-0000-00000000000b','submitted',null,null,null),
  -- Saanvi — US Regular Decision, in progress.
  ('e6000000-0000-0000-0000-00000000bb06','e5000000-0000-0000-0000-00000000bb06','e0000000-0000-0000-0000-00000000000b','preparing',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb07','e5000000-0000-0000-0000-00000000bb07','e0000000-0000-0000-0000-00000000000b','preparing',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb08','e5000000-0000-0000-0000-00000000bb08','e0000000-0000-0000-0000-00000000000b','preparing',null,null,null),
  ('e6000000-0000-0000-0000-00000000bb09','e5000000-0000-0000-0000-00000000bb09','e0000000-0000-0000-0000-00000000000b','preparing',null,null,null),

  -- Dhruv — UCAS, submitted 14 October 2026 against the 15 October deadline.
  ('e6000000-0000-0000-0000-00000000cc01','e5000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c','interview_requested',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc02','e5000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc03','e5000000-0000-0000-0000-00000000cc03','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc04','e5000000-0000-0000-0000-00000000cc04','e0000000-0000-0000-0000-00000000000c','offer_received',null,
   '38 points overall, with 666 at Higher Level including a 6 in Mathematics: Analysis and Approaches HL.',null),
  ('e6000000-0000-0000-0000-00000000cc05','e5000000-0000-0000-0000-00000000cc05','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  -- Dhruv — US: Carnegie Mellon ED and Michigan EA both closed 1 November;
  -- the three Regular Decision applications went in early, on 15 November.
  ('e6000000-0000-0000-0000-00000000cc06','e5000000-0000-0000-0000-00000000cc06','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc07','e5000000-0000-0000-0000-00000000cc07','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc08','e5000000-0000-0000-0000-00000000cc08','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc09','e5000000-0000-0000-0000-00000000cc09','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null),
  ('e6000000-0000-0000-0000-00000000cc10','e5000000-0000-0000-0000-00000000cc10','e0000000-0000-0000-0000-00000000000c','submitted',null,null,null);

-- ============================================================
-- 9. Application requirements
--
--    Tick-then-confirm (CLAUDE.md §4): 'complete' always carries both
--    submitted_at and a real confirmed_by/confirmed_at, so nothing in this
--    data ever reached complete without a counsellor confirming it.
--    ai_extracted is false throughout — no checklist was AI-extracted here.
-- ============================================================

-- Saanvi's five UCAS applications share the same three UCAS requirements,
-- all confirmed before the 12 October submission.
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at)
select a.id, r.title, r.requirement_type, 'complete', false, r.submitted_at::timestamptz,
       'e0000000-0000-0000-0000-000000000001', r.confirmed_at::timestamptz
from (values
  ('e6000000-0000-0000-0000-00000000bb01'::uuid),
  ('e6000000-0000-0000-0000-00000000bb02'::uuid),
  ('e6000000-0000-0000-0000-00000000bb03'::uuid),
  ('e6000000-0000-0000-0000-00000000bb04'::uuid),
  ('e6000000-0000-0000-0000-00000000bb05'::uuid)
) as a(id)
cross join (values
  ('UCAS personal statement','essay','2026-10-05 18:30+05:30','2026-10-09 11:00+05:30'),
  ('Academic reference','recommendation','2026-10-08 10:00+05:30','2026-10-09 11:05+05:30'),
  ('Predicted IB grades submitted','form','2026-10-09 09:30+05:30','2026-10-09 11:10+05:30')
) as r(title, requirement_type, submitted_at, confirmed_at);

-- Saanvi's US applications — the live, half-finished part of her file.
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at) values
  -- Johns Hopkins
  ('e6000000-0000-0000-0000-00000000bb06','Common App personal essay','essay','submitted_awaiting_confirmation',false,'2026-11-18 21:40+05:30',null,null),
  ('e6000000-0000-0000-0000-00000000bb06','Johns Hopkins supplemental essay','essay','needs_revision',false,'2026-11-16 20:10+05:30',null,null),
  ('e6000000-0000-0000-0000-00000000bb06','Official transcript','transcript','complete',false,'2026-11-13 10:00+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:30+05:30'),
  ('e6000000-0000-0000-0000-00000000bb06','Counsellor recommendation','recommendation','complete',false,'2026-11-13 10:05+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:32+05:30'),
  ('e6000000-0000-0000-0000-00000000bb06','HL Biology teacher recommendation','recommendation','awaiting_student',false,null,null,null),
  -- Washington University in St. Louis
  ('e6000000-0000-0000-0000-00000000bb07','WashU supplemental essay','essay','awaiting_student',false,null,null,null),
  ('e6000000-0000-0000-0000-00000000bb07','Official transcript','transcript','complete',false,'2026-11-13 10:00+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:34+05:30'),
  ('e6000000-0000-0000-0000-00000000bb07','Counsellor recommendation','recommendation','complete',false,'2026-11-13 10:05+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:36+05:30'),
  -- University of Michigan
  ('e6000000-0000-0000-0000-00000000bb08','Michigan community essay','essay','submitted_awaiting_confirmation',false,'2026-11-21 19:15+05:30',null,null),
  ('e6000000-0000-0000-0000-00000000bb08','Official transcript','transcript','complete',false,'2026-11-13 10:00+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:38+05:30'),
  -- Emory
  ('e6000000-0000-0000-0000-00000000bb09','Emory supplemental essays','essay','awaiting_student',false,null,null,null),
  ('e6000000-0000-0000-0000-00000000bb09','Official transcript','transcript','complete',false,'2026-11-13 10:00+05:30','e0000000-0000-0000-0000-000000000001','2026-11-14 09:40+05:30'),
  ('e6000000-0000-0000-0000-00000000bb09','CSS Profile for financial aid','form','awaiting_student',false,null,null,null);

-- Dhruv — everything confirmed complete. Cambridge carries the extra
-- Cambridge-specific steps (TMUA admissions test, the SAQ).
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at) values
  ('e6000000-0000-0000-0000-00000000cc01','UCAS personal statement','essay','complete',false,'2026-10-08 17:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-09 10:00+05:30'),
  ('e6000000-0000-0000-0000-00000000cc01','Academic reference','recommendation','complete',false,'2026-10-09 09:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-10 09:20+05:30'),
  ('e6000000-0000-0000-0000-00000000cc01','UCAS application submitted','form','complete',false,'2026-10-14 12:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-14 16:00+05:30'),
  ('e6000000-0000-0000-0000-00000000cc01','My Cambridge Application (SAQ)','form','complete',false,'2026-10-20 18:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-21 09:15+05:30'),
  ('e6000000-0000-0000-0000-00000000cc01','Cambridge TMUA admissions test','other','complete',false,'2026-10-22 13:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-23 09:00+05:30');

-- Dhruv's other four UCAS choices share the standard UCAS set.
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at)
select a.id, r.title, r.requirement_type, 'complete', false, r.submitted_at::timestamptz,
       'e0000000-0000-0000-0000-000000000001', r.confirmed_at::timestamptz
from (values
  ('e6000000-0000-0000-0000-00000000cc02'::uuid),
  ('e6000000-0000-0000-0000-00000000cc03'::uuid),
  ('e6000000-0000-0000-0000-00000000cc04'::uuid),
  ('e6000000-0000-0000-0000-00000000cc05'::uuid)
) as a(id)
cross join (values
  ('UCAS personal statement','essay','2026-10-08 17:00+05:30','2026-10-09 10:00+05:30'),
  ('Academic reference','recommendation','2026-10-09 09:00+05:30','2026-10-10 09:20+05:30'),
  ('Predicted IB grades submitted','form','2026-10-14 12:00+05:30','2026-10-14 16:00+05:30')
) as r(title, requirement_type, submitted_at, confirmed_at);

-- Dhruv's five US applications share the Common App set.
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at)
select a.id, r.title, r.requirement_type, 'complete', false, r.submitted_at::timestamptz,
       'e0000000-0000-0000-0000-000000000001', r.confirmed_at::timestamptz
from (values
  ('e6000000-0000-0000-0000-00000000cc06'::uuid),
  ('e6000000-0000-0000-0000-00000000cc07'::uuid),
  ('e6000000-0000-0000-0000-00000000cc08'::uuid),
  ('e6000000-0000-0000-0000-00000000cc09'::uuid),
  ('e6000000-0000-0000-0000-00000000cc10'::uuid)
) as a(id)
cross join (values
  ('Common App personal essay','essay','2026-10-26 22:00+05:30','2026-10-28 09:30+05:30'),
  ('Official transcript','transcript','2026-10-19 10:00+05:30','2026-10-20 09:00+05:30'),
  ('Counsellor recommendation','recommendation','2026-10-19 10:10+05:30','2026-10-20 09:05+05:30'),
  ('HL Mathematics teacher recommendation','recommendation','2026-10-21 11:00+05:30','2026-10-22 09:10+05:30')
) as r(title, requirement_type, submitted_at, confirmed_at);

-- Carnegie Mellon's own supplements, on top of the shared Common App set.
insert into public.application_requirements
  (application_id, title, requirement_type, status, ai_extracted, submitted_at, confirmed_by, confirmed_at) values
  ('e6000000-0000-0000-0000-00000000cc06','Carnegie Mellon supplemental essays','essay','complete',false,'2026-10-29 20:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-30 09:00+05:30'),
  ('e6000000-0000-0000-0000-00000000cc06','Early Decision agreement','form','complete',false,'2026-10-30 10:00+05:30','e0000000-0000-0000-0000-000000000001','2026-10-30 11:00+05:30');

-- ============================================================
-- 10. Roadmap: milestones and tasks
--
--     Tick-then-confirm integrity, strictly:
--       complete        -> pending_review_at set, confirmed_by + confirmed_at set
--       pending_review  -> pending_review_at set, confirmed_by null
--       in_progress /
--       not_started     -> no pending_review_at, no confirmation
--     evidence_url is intentionally null everywhere (see the header note on
--     Storage); evidence_comment carries what the student said on submitting.
-- ============================================================

insert into public.roadmap_milestones (id, student_id, title, template_source) values
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a','Grade 11 — Getting Started',null),
  ('e4000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b','Grade 12 — UCAS',null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b','Grade 12 — US Regular Decision',null),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c','Grade 12 — Submitted',null),
  ('e4000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c','Grade 12 — Interviews & Decisions',null);

insert into public.tasks
  (milestone_id, student_id, title, category, assignee, status, due_date,
   evidence_comment, pending_review_at, confirmed_by, confirmed_at)
values
  -- ---------- Aniruddh: mostly still to do ----------
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Finish your Epicenter profile and onboarding','documents_admin','student','complete','2026-09-25',
   'Done — added my Model UN and basketball details.','2026-09-20 11:45+05:30','e0000000-0000-0000-0000-000000000001','2026-09-22 09:30+05:30'),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Build a first exploratory list of 6-8 universities','other','student','pending_review','2026-11-21',
   'Added six, including NUS which I put forward myself. Not sure about the US ones yet.','2026-11-20 22:10+05:30',null,null),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Write a one-page note on why Economics','essay','student','in_progress','2026-12-12',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Register for the March 2027 SAT','testing','student','not_started','2027-01-15',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Research three summer programmes in economics or public policy','ec','student','not_started','2027-01-30',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Book a subject-choice review before the HL History decision','documents_admin','student','not_started','2026-12-05',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000aa01','e0000000-0000-0000-0000-00000000000a',
   'Collect Term 1 report to set a predicted-grade baseline','academic','counsellor','not_started','2026-12-18',null,null,null,null),

  -- ---------- Saanvi: UCAS done, US mid-flight ----------
  ('e4000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b',
   'Finalise the UCAS personal statement','essay','student','complete','2026-10-06',
   'Fifth draft. Cut the intro right down like we discussed.','2026-10-05 18:35+05:30','e0000000-0000-0000-0000-000000000001','2026-10-09 11:00+05:30'),
  ('e4000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b',
   'Ask Dr Rao for the academic reference','documents_admin','student','complete','2026-09-25',
   'He has agreed and submitted it.','2026-09-22 16:00+05:30','e0000000-0000-0000-0000-000000000001','2026-09-23 09:40+05:30'),
  ('e4000000-0000-0000-0000-00000000bb01','e0000000-0000-0000-0000-00000000000b',
   'Submit the UCAS application','documents_admin','student','complete','2026-10-15',
   'Submitted all five choices.','2026-10-12 15:20+05:30','e0000000-0000-0000-0000-000000000001','2026-10-13 09:10+05:30'),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Draft the Common App personal essay','essay','student','pending_review','2026-11-20',
   'Fourth draft. I rewrote the opening around the NCBS placement instead of the dance.','2026-11-18 21:45+05:30',null,null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Ask Ms Dsouza (HL Biology) for a US recommendation','documents_admin','student','pending_review','2026-11-22',
   'Asked her on Friday, she said yes. Waiting on the upload.','2026-11-21 11:30+05:30',null,null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Rewrite the Johns Hopkins supplement','essay','student','in_progress','2026-12-05',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Write the WashU and Emory supplements','essay','student','not_started','2026-12-18',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Submit the CSS Profile for US financial aid','documents_admin','student','not_started','2026-12-31',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000bb02','e0000000-0000-0000-0000-00000000000b',
   'Hold HL Chemistry at 6 or above through the mocks','academic','student','in_progress','2027-01-23',null,null,null,null),

  -- ---------- Dhruv: nearly all done; what is left is waiting ----------
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Submit UCAS by the 15 October deadline','documents_admin','student','complete','2026-10-15',
   'Submitted on the 14th. All five in.','2026-10-14 12:05+05:30','e0000000-0000-0000-0000-000000000001','2026-10-14 16:00+05:30'),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Complete the My Cambridge Application (SAQ)','documents_admin','student','complete','2026-10-22',
   'Submitted.','2026-10-20 18:05+05:30','e0000000-0000-0000-0000-000000000001','2026-10-21 09:15+05:30'),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Sit the Cambridge TMUA','testing','student','complete','2026-10-22',
   'Sat it on the 22nd. Paper 2 was rough but I finished.','2026-10-22 13:10+05:30','e0000000-0000-0000-0000-000000000001','2026-10-23 09:00+05:30'),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Submit the Carnegie Mellon Early Decision application','documents_admin','student','complete','2026-11-01',
   'In, with the ED agreement signed.','2026-10-30 10:05+05:30','e0000000-0000-0000-0000-000000000001','2026-10-31 09:20+05:30'),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Submit the Michigan Early Action application','documents_admin','student','complete','2026-11-01',
   'Submitted the same evening as CMU.','2026-10-30 21:40+05:30','e0000000-0000-0000-0000-000000000001','2026-10-31 09:22+05:30'),
  ('e4000000-0000-0000-0000-00000000cc01','e0000000-0000-0000-0000-00000000000c',
   'Submit the remaining US applications (Georgia Tech, UIUC, Purdue)','documents_admin','student','complete','2026-12-15',
   'All three in early — I would rather not be doing this in January.','2026-11-15 19:30+05:30','e0000000-0000-0000-0000-000000000001','2026-11-16 09:15+05:30'),
  ('e4000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c',
   'Prepare for the Cambridge Computer Science interview (9 December)','academic','student','in_progress','2026-12-08',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c',
   'Submit the CSS Profile for US financial aid','documents_admin','student','not_started','2026-12-31',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c',
   'Hold HL Mathematics AA at 7 for the Edinburgh condition','academic','student','in_progress','2027-05-01',null,null,null,null),
  ('e4000000-0000-0000-0000-00000000cc02','e0000000-0000-0000-0000-00000000000c',
   'Decide on the Edinburgh offer once Cambridge and CMU respond','other','student','not_started','2027-01-31',null,null,null,null);

-- ============================================================
-- 11. Meeting notes and student updates
--
--     A mix of shared (the student can read these) and private
--     (counsellor-only, enforced by RLS, never reachable by a student by any
--     route). Written as a working counsellor actually writes: short, specific,
--     a record rather than prose. ai_cleaned is false on every row, so none of
--     these carry the .ai-badge and AI clean-up can be demonstrated live.
--
--     raw_text is backfilled to equal final_text at the end of this section:
--     that is exactly what createNote() stores for a note that never went
--     through AI clean-up, so the audit column matches real app behaviour.
-- ============================================================

insert into public.notes (student_id, author_id, visibility, type, raw_text, final_text, ai_cleaned, created_at) values
  -- ---------- Aniruddh ----------
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'First proper sit-down. Aniruddh is set on Economics and can articulate why, which is further along than most of Grade 11. Strong on the quantitative side (HL Maths AA, HL Econ) and his HL History is a genuine asset for the UK personal statement later. Agreed next steps: build an exploratory list of six to eight, start a one-page note on why Economics, and look at the March SAT rather than rushing a December sitting.',
   false,'2026-09-24 10:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001','private','meeting',
   null,
   'Family context to keep in mind. Father is an engineer and was fairly direct that he sees Economics as a softer option; he raised Computer Science twice unprompted. Aniruddh went quiet when it came up. Do not push the US list hard in front of the parents yet — cost will be the real objection and we have no aid picture. Revisit after the Term 1 report, and handle the subject-choice conversation with him alone first.',
   false,'2026-09-24 11:15+05:30'),
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Went through the exploratory list. LSE is a reach on current evidence and he knows it, which is fine to keep as a stretch. Warwick looks like the realistic target and the course structure suits him. Edinburgh, Michigan and Boston University stay on for now, uncategorised, until we see Term 1. He added NUS himself and made a sensible case for it. Nothing to convert into an application yet — that is a Grade 12 conversation.',
   false,'2026-11-10 14:00+05:30'),

  -- ---------- Saanvi ----------
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Grade 12 kickoff. Predicted 41 with HL Bio, HL Chem and HL Maths AA, which keeps every UK biochemistry course on the table including Imperial. Plan agreed: UCAS first and properly, submitted well before Christmas, then turn to the US Regular Decision set over the winter break. Saanvi wants lab exposure early, so course structure matters more than ranking here.',
   false,'2026-08-12 09:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Personal statement session. The NCBS attachment is the strongest thing she has and it was buried in paragraph four. Restructured so it opens there. Cut the Bharatanatyam paragraph down to two lines — it shows commitment but it is not what a biochemistry admissions tutor is reading for. She is redrafting by the weekend.',
   false,'2026-09-21 15:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','private','meeting',
   null,
   'Parents came in for the second half and the disagreement is real. Mother wants Medicine in the UK and has clearly been researching it; Saanvi does not want clinical work and said so, carefully. She is managing the pressure well but it is costing her. Watch the workload: she is carrying three HLs, a redraft cycle and the US supplements. If anything slips, slip the Emory application rather than the essays.',
   false,'2026-09-21 16:10+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Final UCAS read-through. Statement is done and reads as hers. Reference in from Dr Rao, predicted grades attached. Submitting all five on Monday: Imperial, UCL, Edinburgh, Manchester, Bristol. Manchester is the genuine safety and she is comfortable with that.',
   false,'2026-10-09 11:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-00000000000b','shared','student_update',
   null,
   'Submitted UCAS today, all five choices went in. Starting on the Common App essay this week. I think I want to lead with the NCBS lab placement there too, but written differently so it is not just the personal statement again.',
   false,'2026-10-12 17:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'US planning session. Four Regular Decision applications: Hopkins, WashU, Michigan, Emory. Transcript and my recommendation are already in for all four. Priorities in order: finish the Common App essay, rewrite the Hopkins supplement, then WashU and Emory over the break. CSS Profile before the end of December — she needs aid, so that cannot slide.',
   false,'2026-11-10 16:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001','private','meeting',
   null,
   'Sent the Hopkins supplement back for a rewrite. It is competent but it is a list of achievements, not an answer to the question — and it reuses two sentences from the UCAS statement almost verbatim, which I have flagged to her as an academic-integrity point as much as a quality one. She took it fine. Mocks start in January, so the realistic window for the remaining supplements is the December break.',
   false,'2026-11-17 09:20+05:30'),

  -- ---------- Dhruv ----------
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Grade 12 kickoff. Predicted 43 with HL Maths AA, HL Physics and HL Computer Science, SAT 1560. Cambridge is a genuine reach rather than a fantasy, so we plan around the 15 October deadline and the TMUA from the start. US side: Carnegie Mellon as the Early Decision, Michigan Early Action, then a Regular Decision set. Agreed to front-load everything to October so December is free for interviews.',
   false,'2026-08-11 10:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Cambridge strategy. Personal statement is almost entirely about the systems work and the open-source contributions, which is the right call for a CS course — it reads like someone who programmes rather than someone who likes the idea of programming. TMUA booked for 22 October. Practice set agreed: two past papers a week until then, Paper 2 weighted.',
   false,'2026-09-14 14:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Pre-submission check. All five UCAS choices confirmed: Cambridge, Imperial, UCL, Edinburgh, Warwick. Reference in, SAQ ready to file after submission. Submitting on the 14th rather than the 15th so there is a day of slack.',
   false,'2026-10-07 11:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Carnegie Mellon ED and Michigan EA both ready. Common App essay is strong — the one about debugging his own robotics code for three weeks and what it taught him about being wrong. Supplements done. Both go in tomorrow, 30 October, ahead of the 1 November deadline.',
   false,'2026-10-30 09:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','private','meeting',
   null,
   'Finances are the real constraint and he knows it. Carnegie Mellon at full cost is not happening; if the ED comes through without substantial aid the family is in a difficult position, and ED is binding. I have been explicit with him that the financial-aid conversation happens before any acceptance, and that a binding ED with no aid is a situation we plan for now rather than in December. Parents are supportive but stretched. The UK route is the affordable one and Edinburgh is already a real option.',
   false,'2026-10-30 10:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-00000000000c','shared','student_update',
   null,
   'Got the Edinburgh conditional offer today. 38 points with 666 at HL including a 6 in Maths AA. My predicted is 43 so it should be fine, but I did not expect to hear this early.',
   false,'2026-11-18 18:30+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','shared','meeting',
   null,
   'Two things. Edinburgh conditional offer is in — 38 overall, 666 at HL with a 6 in Maths AA, comfortably inside his predicted. That is a real safety net now and it changes the tone of the whole process. Second, Cambridge interview invitation arrived: 9 December. Prep plan agreed — supervision-style problems out loud, not silent practice, and he needs to get comfortable saying "I do not know, but here is how I would approach it". Three mock sessions before the 8th.',
   false,'2026-11-19 15:00+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001','private','meeting',
   null,
   'He is more anxious about the interview than he is letting on — asked twice whether a bad interview would "undo" the application. Reassure but do not over-reassure; he responds to being given something concrete to do. Also worth noting he is now holding an Edinburgh offer, a binding CMU ED decision due mid-December and a Cambridge interview in the same fortnight. If the ED comes back as an admit without aid, that conversation needs to happen with both parents in the room, not over email.',
   false,'2026-11-19 16:00+05:30');

-- Match what createNote() writes when no clean-up happened: raw_text == final_text.
update public.notes
set raw_text = final_text
where student_id in (
  'e0000000-0000-0000-0000-00000000000a',
  'e0000000-0000-0000-0000-00000000000b',
  'e0000000-0000-0000-0000-00000000000c'
) and raw_text is null;

-- ============================================================
-- 12. Calendar — past meetings plus exactly one upcoming per student
--
--     Times are IST (+05:30). Today is Monday 23 November 2026, so every
--     "past" meeting below is a real weekday before that date and the three
--     upcoming ones fall on 25, 26 and 27 November. google_synced is false
--     throughout — no Google account is connected in this dataset.
-- ============================================================

insert into public.calendar_events
  (student_id, counsellor_id, title, starts_at, ends_at, google_synced, google_event_id)
values
  -- Aniruddh
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001',
   'Intro meeting — Aniruddh Kulkarni','2026-09-24 10:30+05:30','2026-09-24 11:15+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001',
   'Shortlist exploration — Aniruddh Kulkarni','2026-11-10 14:00+05:30','2026-11-10 14:45+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000a','e0000000-0000-0000-0000-000000000001',
   'Subject choice and SAT timing — Aniruddh Kulkarni','2026-11-27 10:30+05:30','2026-11-27 11:15+05:30',false,null),

  -- Saanvi
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001',
   'Grade 12 kickoff — Saanvi Krishnamurthy','2026-08-12 09:30+05:30','2026-08-12 10:15+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001',
   'Personal statement workshop — Saanvi Krishnamurthy','2026-09-21 15:00+05:30','2026-09-21 16:30+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001',
   'UCAS final read-through — Saanvi Krishnamurthy','2026-10-09 11:30+05:30','2026-10-09 12:15+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001',
   'US Regular Decision planning — Saanvi Krishnamurthy','2026-11-10 16:00+05:30','2026-11-10 16:45+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000b','e0000000-0000-0000-0000-000000000001',
   'Supplement review before the December break — Saanvi Krishnamurthy','2026-11-26 14:00+05:30','2026-11-26 14:45+05:30',false,null),

  -- Dhruv
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'Grade 12 kickoff — Dhruv Nambiar','2026-08-11 10:00+05:30','2026-08-11 10:45+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'Cambridge strategy and TMUA plan — Dhruv Nambiar','2026-09-14 14:30+05:30','2026-09-14 15:15+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'UCAS pre-submission check — Dhruv Nambiar','2026-10-07 11:00+05:30','2026-10-07 11:45+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'Carnegie Mellon ED and Michigan EA final check — Dhruv Nambiar','2026-10-30 09:30+05:30','2026-10-30 10:30+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'Edinburgh offer and interview prep — Dhruv Nambiar','2026-11-19 15:00+05:30','2026-11-19 16:00+05:30',false,null),
  ('e0000000-0000-0000-0000-00000000000c','e0000000-0000-0000-0000-000000000001',
   'Cambridge interview mock 1 — Dhruv Nambiar','2026-11-25 11:00+05:30','2026-11-25 12:00+05:30',false,null);

-- ============================================================
-- 13. Notifications
--
--     Type values and title phrasing match the three real event points the
--     app itself writes through lib/notifications.ts ('meeting',
--     'task_assigned', 'reassignment'), so seeded rows are indistinguishable
--     from rows the app creates. Most are left unread so the bell shows a
--     count on first login.
-- ============================================================

insert into public.notifications (user_id, type, title, body, cta_label, cta_href, read_at, created_at) values
  -- Aniruddh
  ('e0000000-0000-0000-0000-00000000000a','meeting',
   'Your counsellor scheduled a meeting: Subject choice and SAT timing',
   'Friday 27 November, 10:30 am with Lakshmi Venkataraman.',
   'View calendar','/student/calendar',null,'2026-11-20 09:05+05:30'),
  ('e0000000-0000-0000-0000-00000000000a','task_assigned',
   'New task: Research three summer programmes in economics or public policy',
   'Due 30 January 2027.','View roadmap','/student/roadmap',null,'2026-11-10 14:50+05:30'),
  ('e0000000-0000-0000-0000-00000000000a','task_assigned',
   'New task: Write a one-page note on why Economics',
   'Due 12 December 2026.','View roadmap','/student/roadmap','2026-11-11 07:30+05:30','2026-09-24 11:30+05:30'),

  -- Saanvi
  ('e0000000-0000-0000-0000-00000000000b','meeting',
   'Your counsellor scheduled a meeting: Supplement review before the December break',
   'Thursday 26 November, 2:00 pm with Lakshmi Venkataraman.',
   'View calendar','/student/calendar',null,'2026-11-20 09:10+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','task_assigned',
   'New task: Rewrite the Johns Hopkins supplement',
   'Due 5 December 2026.','View roadmap','/student/roadmap',null,'2026-11-17 09:25+05:30'),
  ('e0000000-0000-0000-0000-00000000000b','task_assigned',
   'New task: Submit the CSS Profile for US financial aid',
   'Due 31 December 2026.','View roadmap','/student/roadmap','2026-11-11 08:00+05:30','2026-11-10 16:40+05:30'),

  -- Dhruv
  ('e0000000-0000-0000-0000-00000000000c','meeting',
   'Your counsellor scheduled a meeting: Cambridge interview mock 1',
   'Wednesday 25 November, 11:00 am with Lakshmi Venkataraman.',
   'View calendar','/student/calendar',null,'2026-11-19 16:10+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','task_assigned',
   'New task: Prepare for the Cambridge Computer Science interview (9 December)',
   'Due 8 December 2026.','View roadmap','/student/roadmap',null,'2026-11-19 16:05+05:30'),
  ('e0000000-0000-0000-0000-00000000000c','task_assigned',
   'New task: Decide on the Edinburgh offer once Cambridge and CMU respond',
   'Due 31 January 2027.','View roadmap','/student/roadmap','2026-11-20 07:15+05:30','2026-11-19 16:08+05:30');

-- ============================================================
-- 14. Self-check — fail loudly rather than leave a broken demo
-- ============================================================

do $$
declare
  n_accounts int;
  n_caseload int;
  n_foreign int;
  n_bad_complete int;
  n_bad_pending int;
  n_bad_req int;
  n_ai int;
begin
  select count(*) into n_accounts from public.users where email like '%@indusdemo.test';
  if n_accounts <> 4 then
    raise exception 'Expected 4 accounts, found %', n_accounts;
  end if;

  -- The counsellor must have exactly these three students and nobody else.
  select count(*) into n_caseload
  from public.counsellor_caseloads
  where counsellor_id = 'e0000000-0000-0000-0000-000000000001';
  if n_caseload <> 3 then
    raise exception 'Expected a caseload of 3, found %', n_caseload;
  end if;

  select count(*) into n_foreign
  from public.student_profiles
  where assigned_counsellor_id = 'e0000000-0000-0000-0000-000000000001'
    and user_id not in (
      'e0000000-0000-0000-0000-00000000000a',
      'e0000000-0000-0000-0000-00000000000b',
      'e0000000-0000-0000-0000-00000000000c');
  if n_foreign > 0 then
    raise exception '% students outside this demo are assigned to the demo counsellor', n_foreign;
  end if;

  -- Tick-then-confirm: nothing is complete without a confirmation, and
  -- nothing awaiting review is pre-confirmed.
  select count(*) into n_bad_complete
  from public.tasks
  where student_id::text like 'e0000000%'
    and status = 'complete'
    and (confirmed_by is null or confirmed_at is null or pending_review_at is null
         or pending_review_at > confirmed_at);
  if n_bad_complete > 0 then
    raise exception '% complete tasks skipped the confirmation gate', n_bad_complete;
  end if;

  select count(*) into n_bad_pending
  from public.tasks
  where student_id::text like 'e0000000%'
    and status = 'pending_review'
    and (pending_review_at is null or confirmed_by is not null);
  if n_bad_pending > 0 then
    raise exception '% pending_review tasks are malformed', n_bad_pending;
  end if;

  select count(*) into n_bad_req
  from public.application_requirements r
  join public.applications a on a.id = r.application_id
  where a.student_id::text like 'e0000000%'
    and r.status = 'complete'
    and (r.confirmed_by is null or r.confirmed_at is null or r.submitted_at is null);
  if n_bad_req > 0 then
    raise exception '% complete requirements skipped the confirmation gate', n_bad_req;
  end if;

  -- No faked AI anywhere in this dataset.
  select (select count(*) from public.notes where student_id::text like 'e0000000%' and ai_cleaned)
       + (select count(*) from public.application_requirements r
            join public.applications a on a.id = r.application_id
           where a.student_id::text like 'e0000000%' and r.ai_extracted)
       + (select count(*) from public.ai_action_log where student_id::text like 'e0000000%')
       + (select count(*) from public.student_signals where student_id::text like 'e0000000%')
       + (select count(*) from public.risk_flags where student_id::text like 'e0000000%')
       + (select count(*) from public.reassignment_snapshots where student_id::text like 'e0000000%')
    into n_ai;
  if n_ai > 0 then
    raise exception '% AI artefacts were seeded; this dataset must contain none', n_ai;
  end if;

  raise notice 'Demo caseload ready: % accounts, % students on Lakshmi Venkataraman''s caseload.', n_accounts, n_caseload;
end $$;
