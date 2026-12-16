-- Stage 16 Agent C fixtures (@epicenter-test.dev only). Idempotent.
-- Two counsellors of our own, so no other spec's caseload counts change:
--   s16c-counsellor  (Amara, Bilal, Chen in Grade 11, and Asha who asks for a roadmap)
--   s16c-counsellor2 (Dev, Grade 12): the "outside my caseload" student.
-- Sections come from student_enrolments for the current year.
do $$
declare r record;
begin
  for r in select * from (values
    ('16c00000-0000-0000-0000-000000000001'::uuid, 's16c-counsellor@epicenter-test.dev', 'Corin Counsellor', 'counsellor'),
    ('16c00000-0000-0000-0000-000000000002'::uuid, 's16c-counsellor2@epicenter-test.dev', 'Cleo Counsellor', 'counsellor'),
    ('16c00000-0000-0000-0000-000000000011'::uuid, 's16c-amara@epicenter-test.dev', 'Amara Template', 'student'),
    ('16c00000-0000-0000-0000-000000000012'::uuid, 's16c-bilal@epicenter-test.dev', 'Bilal Template', 'student'),
    ('16c00000-0000-0000-0000-000000000013'::uuid, 's16c-chen@epicenter-test.dev', 'Chen Template', 'student'),
    ('16c00000-0000-0000-0000-000000000014'::uuid, 's16c-dev@epicenter-test.dev', 'Dev Elsewhere', 'student'),
    ('16c00000-0000-0000-0000-000000000015'::uuid, 's16c-asha@epicenter-test.dev', 'Asha Asks', 'student')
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
where id in ('16c00000-0000-0000-0000-000000000001', '16c00000-0000-0000-0000-000000000002');
insert into public.student_profiles (user_id, grade, subjects, intended_major, preferred_countries, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('16c00000-0000-0000-0000-000000000011', 11, '["Economics HL"]', null, '[]', '16c00000-0000-0000-0000-000000000001', now(), 7, now()),
       ('16c00000-0000-0000-0000-000000000012', 11, '["Physics HL"]', null, '[]', '16c00000-0000-0000-0000-000000000001', now(), 7, now()),
       ('16c00000-0000-0000-0000-000000000013', 11, '["History HL"]', null, '[]', '16c00000-0000-0000-0000-000000000001', now(), 7, now()),
       ('16c00000-0000-0000-0000-000000000014', 12, '["Biology HL"]', null, '[]', '16c00000-0000-0000-0000-000000000002', now(), 7, now()),
       ('16c00000-0000-0000-0000-000000000015', 11, '["Economics HL", "Mathematics AA HL"]', 'Economics', '["United Kingdom"]', '16c00000-0000-0000-0000-000000000001', now(), 7, now())
on conflict (user_id) do nothing;
insert into public.student_enrolments (student_id, academic_year_id, grade, counsellor_id)
select sp.user_id, public.current_academic_year_id(), sp.grade, sp.assigned_counsellor_id from public.student_profiles sp
where sp.user_id::text like '16c00000-%'
on conflict (student_id, academic_year_id) do nothing;
update public.student_enrolments e set section = s.section
from (values ('16c00000-0000-0000-0000-000000000011'::uuid, 'A'), ('16c00000-0000-0000-0000-000000000012'::uuid, 'A'),
             ('16c00000-0000-0000-0000-000000000013'::uuid, 'B'), ('16c00000-0000-0000-0000-000000000014'::uuid, 'A'),
             ('16c00000-0000-0000-0000-000000000015'::uuid, 'B')) as s(id, section)
where e.student_id = s.id and e.academic_year_id = public.current_academic_year_id();
-- Bilal already has one task the starter template also contains (the overlap the preview reports).
insert into public.roadmap_milestones (id, student_id, title)
values ('16c00000-0000-0000-0000-0000000000a1', '16c00000-0000-0000-0000-000000000012', 'Getting started')
on conflict (id) do nothing;
insert into public.tasks (id, student_id, milestone_id, title, category, status)
values ('16c00000-0000-0000-0000-0000000000b1', '16c00000-0000-0000-0000-000000000012', '16c00000-0000-0000-0000-0000000000a1', 'Book a first meeting with your counsellor', 'other', 'not_started')
on conflict (id) do nothing;
