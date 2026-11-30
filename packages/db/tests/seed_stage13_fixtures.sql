-- Stage 13 E2E / integration fixtures (@epicenter-test.dev only). Idempotent.
do $$
declare r record;
begin
  for r in select * from (values
    ('13000000-0000-0000-0000-000000000001'::uuid, 's13-student@epicenter-test.dev', 'Compass Tester', 'student'),
    ('13000000-0000-0000-0000-000000000002'::uuid, 's13-parent@epicenter-test.dev', 'Parent Tester', 'parent'),
    ('13000000-0000-0000-0000-000000000003'::uuid, 's13-parent-other@epicenter-test.dev', 'Unlinked Parent', 'parent'),
    ('13000000-0000-0000-0000-000000000004'::uuid, 's13-admin@epicenter-test.dev', 'Epicenter Admin Tester', 'epicenter_admin')
  ) as t(id, email, full_name, role) loop
    if exists (select 1 from auth.users where id = r.id) then continue; end if;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
      extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(), now(), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name, 'role', r.role), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
    -- Sign-up metadata cannot grant the new roles, so replace the new row.
    delete from public.users where id = r.id;
    insert into public.users (id, email, full_name, role) values (r.id, r.email, r.full_name, r.role);
  end loop;
end $$;
insert into public.student_profiles (user_id, grade, subjects, intended_major, career_interest, extracurriculars, hobbies, preferred_countries, test_scores, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('13000000-0000-0000-0000-000000000001', 11, '["Economics HL","Mathematics: Analysis and Approaches HL","Psychology SL"]', 'Sociology', 'Social research',
  '[{"activity":"Debate club","role":"Member","duration":"1 yr"}]', '["Chess"]', '["United Kingdom"]', '{"IB Predicted": 37}',
  '33333333-3333-3333-3333-333333333333', now(), 7, now())
on conflict (user_id) do nothing;
