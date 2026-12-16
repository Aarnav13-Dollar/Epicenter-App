-- Stage 16 Agent B fixtures (@epicenter-test.dev only). Idempotent.
-- A counsellor of their own, two students on that caseload (one for the
-- integration test, one for E2E), and a second counsellor with no caseload,
-- so no other spec's counts change.
do $$
declare r record;
begin
  for r in select * from (values
    ('16b00000-0000-0000-0000-000000000001'::uuid, 's16b-counsellor@epicenter-test.dev', 'Bina Counsellor', 'counsellor'),
    ('16b00000-0000-0000-0000-000000000002'::uuid, 's16b-student@epicenter-test.dev', 'Arjun Activities', 'student'),
    ('16b00000-0000-0000-0000-000000000003'::uuid, 's16b-e2e@epicenter-test.dev', 'Meera Profile', 'student'),
    ('16b00000-0000-0000-0000-000000000004'::uuid, 's16b-outsider@epicenter-test.dev', 'Omar Outsider', 'counsellor')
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
update public.users set role = 'counsellor' where id in ('16b00000-0000-0000-0000-000000000001', '16b00000-0000-0000-0000-000000000004') and role <> 'counsellor';
insert into public.student_profiles (user_id, grade, subjects, intended_major, preferred_countries, test_scores, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('16b00000-0000-0000-0000-000000000002', 11, '["Economics HL"]', 'Psychology', '["United Kingdom"]', '{"IB Predicted": 38}', '16b00000-0000-0000-0000-000000000001', now(), 7, now()),
       ('16b00000-0000-0000-0000-000000000003', 11, '["Economics HL"]', 'Psychology', '["United Kingdom"]', '{"IB Predicted": 38}', '16b00000-0000-0000-0000-000000000001', now(), 7, now())
on conflict (user_id) do nothing;
insert into public.student_enrolments (student_id, academic_year_id, grade, counsellor_id)
select sp.user_id, public.current_academic_year_id(), sp.grade, sp.assigned_counsellor_id from public.student_profiles sp
where sp.user_id in ('16b00000-0000-0000-0000-000000000002', '16b00000-0000-0000-0000-000000000003')
on conflict (student_id, academic_year_id) do nothing;
