-- Stage 16 Phase 0 fixtures (@epicenter-test.dev only). Idempotent.
-- Two students only the year-rollover tests move: one in Grade 11, one in Grade 12,
-- on rls-counsellor2's caseload so no other spec's counts change.
-- ID prefixes reserved for Stage 16 agents' own fixtures: 16000000 (Phase 0),
-- 16a…16f (agents A–F), e.g. '16a00000-0000-0000-0000-000000000001'.
do $$
declare r record;
begin
  for r in select * from (values
    ('16000000-0000-0000-0000-000000000011'::uuid, 's16-rollover-g11@epicenter-test.dev', 'Rollover Eleven'),
    ('16000000-0000-0000-0000-000000000012'::uuid, 's16-rollover-g12@epicenter-test.dev', 'Rollover Twelve')
  ) as t(id, email, full_name) loop
    if exists (select 1 from auth.users where id = r.id) then continue; end if;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
      extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(), now(), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name, 'role', 'student'), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;
end $$;
insert into public.student_profiles (user_id, grade, subjects, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('16000000-0000-0000-0000-000000000011', 11, '["Economics HL"]', '44444444-4444-4444-4444-444444444444', now(), 7, now()),
       ('16000000-0000-0000-0000-000000000012', 12, '["History HL"]', '44444444-4444-4444-4444-444444444444', now(), 7, now())
on conflict (user_id) do nothing;
-- The profile trigger enrols them in the current year; make sure, for older databases.
insert into public.student_enrolments (student_id, academic_year_id, grade, counsellor_id)
select sp.user_id, public.current_academic_year_id(), sp.grade, sp.assigned_counsellor_id from public.student_profiles sp
where sp.user_id in ('16000000-0000-0000-0000-000000000011', '16000000-0000-0000-0000-000000000012')
on conflict (student_id, academic_year_id) do nothing;
