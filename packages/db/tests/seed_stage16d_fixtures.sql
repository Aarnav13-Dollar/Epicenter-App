-- Stage 16 Agent D fixtures (Ask Epicenter). @epicenter-test.dev only. Idempotent.
-- Two counsellors of our own, so no other spec's caseload counts change, and
-- three students:
--   s16d-student1: grade 12, on s16d-counsellor1. Grades, roadmap, shortlist,
--                  one shared note and one PRIVATE note (the RLS canary).
--   s16d-student2: grade 11, on s16d-counsellor2. Its own private note and a
--                  shortlist entry that student1 must never see.
--   s16d-limit:    only the daily-limit test uses it (it ends the day at the limit).
-- Password: Test-Passw0rd!
do $$
declare r record;
begin
  for r in select * from (values
    ('16d00000-0000-0000-0000-000000000001'::uuid, 's16d-student1@epicenter-test.dev', 'Meera Chat', 'student'),
    ('16d00000-0000-0000-0000-000000000002'::uuid, 's16d-student2@epicenter-test.dev', 'Rohan Chat', 'student'),
    ('16d00000-0000-0000-0000-000000000005'::uuid, 's16d-limit@epicenter-test.dev', 'Limit Chat', 'student'),
    ('16d00000-0000-0000-0000-000000000003'::uuid, 's16d-counsellor1@epicenter-test.dev', 'Anita Chat', 'counsellor'),
    ('16d00000-0000-0000-0000-000000000004'::uuid, 's16d-counsellor2@epicenter-test.dev', 'Vikram Chat', 'counsellor')
  ) as t(id, email, full_name, role) loop
    if exists (select 1 from auth.users where id = r.id) then continue; end if;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
      extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(), now(), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name, 'role', r.role), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;
end $$;

update public.users set product_tour_completed_at = coalesce(product_tour_completed_at, now())
where id::text like '16d00000-%';

insert into public.student_profiles (user_id, grade, subjects, intended_major, career_interest, preferred_countries, test_scores,
  predicted_grades, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values
  ('16d00000-0000-0000-0000-000000000001', 12, '["Economics HL", "Mathematics AA SL", "History HL"]', 'Economics', 'Policy research',
   '["United Kingdom", "Canada"]', '{"IELTS": "8"}', '{"Economics HL": 6, "History HL": 6}',
   '16d00000-0000-0000-0000-000000000003', now(), 7, now()),
  ('16d00000-0000-0000-0000-000000000002', 11, '["Physics HL"]', 'Engineering', null, '["United States"]', '{}', '{}',
   '16d00000-0000-0000-0000-000000000004', now(), 7, now()),
  ('16d00000-0000-0000-0000-000000000005', 11, '["Biology HL"]', null, null, '[]', '{}', '{}',
   '16d00000-0000-0000-0000-000000000004', now(), 7, now())
on conflict (user_id) do nothing;

insert into public.counsellor_caseloads (counsellor_id, student_id)
select v.c, v.s from (values
  ('16d00000-0000-0000-0000-000000000003'::uuid, '16d00000-0000-0000-0000-000000000001'::uuid),
  ('16d00000-0000-0000-0000-000000000004'::uuid, '16d00000-0000-0000-0000-000000000002'::uuid),
  ('16d00000-0000-0000-0000-000000000004'::uuid, '16d00000-0000-0000-0000-000000000005'::uuid)
) v(c, s)
where not exists (select 1 from public.counsellor_caseloads cc where cc.counsellor_id = v.c and cc.student_id = v.s);

insert into public.notes (id, student_id, author_id, visibility, type, final_text) values
  ('16d00000-0000-0000-0000-0000000000a1', '16d00000-0000-0000-0000-000000000001', '16d00000-0000-0000-0000-000000000003',
   'shared', 'meeting', 'Shared 16D: we agreed to focus on the Warwick and LSE applications first.'),
  ('16d00000-0000-0000-0000-0000000000a2', '16d00000-0000-0000-0000-000000000001', '16d00000-0000-0000-0000-000000000003',
   'private', 'meeting', 'PRIVATE-16D-CANARY: family finances are tight, discuss scholarships gently.'),
  ('16d00000-0000-0000-0000-0000000000a3', '16d00000-0000-0000-0000-000000000002', '16d00000-0000-0000-0000-000000000004',
   'private', 'meeting', 'PRIVATE-16D-OTHER: second student private note.')
on conflict (id) do nothing;

insert into public.student_grades (id, student_id, subject, level, term, grade, source, created_by) values
  ('16d00000-0000-0000-0000-0000000000b1', '16d00000-0000-0000-0000-000000000001', 'Economics', 'HL', 'Grade 11 Final', '6', 'manual', '16d00000-0000-0000-0000-000000000001'),
  ('16d00000-0000-0000-0000-0000000000b2', '16d00000-0000-0000-0000-000000000001', 'Mathematics AA', 'SL', 'Grade 11 Final', '5', 'manual', '16d00000-0000-0000-0000-000000000001'),
  ('16d00000-0000-0000-0000-0000000000b3', '16d00000-0000-0000-0000-000000000002', 'Physics', 'HL', 'Grade 11 Final', '7', 'manual', '16d00000-0000-0000-0000-000000000002')
on conflict (id) do nothing;

insert into public.roadmap_milestones (id, student_id, title) values
  ('16d00000-0000-0000-0000-0000000000c1', '16d00000-0000-0000-0000-000000000001', 'UK applications')
on conflict (id) do nothing;
insert into public.tasks (id, milestone_id, student_id, title, status, category, due_date) values
  ('16d00000-0000-0000-0000-0000000000d1', '16d00000-0000-0000-0000-0000000000c1', '16d00000-0000-0000-0000-000000000001',
   'Finish UCAS personal statement draft', 'in_progress', 'essay', '2027-01-10'),
  ('16d00000-0000-0000-0000-0000000000d2', '16d00000-0000-0000-0000-0000000000c1', '16d00000-0000-0000-0000-000000000001',
   'Ask two teachers for references', 'not_started', 'documents_admin', '2027-01-05'),
  ('16d00000-0000-0000-0000-0000000000d3', '16d00000-0000-0000-0000-0000000000c1', '16d00000-0000-0000-0000-000000000001',
   'Book IELTS test', 'pending_review', 'testing', null)
on conflict (id) do nothing;

insert into public.shortlist_entries (id, student_id, university_name, course, country, deadline, category, status, suggested_by) values
  ('16d00000-0000-0000-0000-0000000000e1', '16d00000-0000-0000-0000-000000000001', 'The University of Warwick', 'Economics', 'United Kingdom', '2027-01-14', 'target', 'approved', 'counsellor'),
  ('16d00000-0000-0000-0000-0000000000e2', '16d00000-0000-0000-0000-000000000001', 'London School of Economics and Political Science', 'Economics', 'United Kingdom', '2027-01-14', 'reach', 'approved', 'counsellor'),
  ('16d00000-0000-0000-0000-0000000000e3', '16d00000-0000-0000-0000-000000000002', 'S16D Other Student University', 'Engineering', 'United States', '2027-01-01', 'reach', 'approved', 'counsellor')
on conflict (id) do nothing;
