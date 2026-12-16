-- Stage 16 Agent F fixtures (@epicenter-test.dev only). Idempotent.
-- A counsellor with two students, two linked parents of the first student (one
-- with consent to the current text, one without) and an administrator who runs
-- the scheduler in tests. Tests add their own tasks and notes on far-future
-- dates and delete them afterwards.
do $$
declare r record;
begin
  for r in select * from (values
    ('16f00000-0000-0000-0000-000000000001'::uuid, 's16f-counsellor@epicenter-test.dev', 'Farah Counsellor', 'counsellor'),
    ('16f00000-0000-0000-0000-000000000002'::uuid, 's16f-student@epicenter-test.dev', 'Felix Student', 'student'),
    ('16f00000-0000-0000-0000-000000000003'::uuid, 's16f-parent@epicenter-test.dev', 'Fiona Parent', 'parent'),
    ('16f00000-0000-0000-0000-000000000004'::uuid, 's16f-parent-noconsent@epicenter-test.dev', 'Frank Parent', 'parent'),
    ('16f00000-0000-0000-0000-000000000005'::uuid, 's16f-admin@epicenter-test.dev', 'Fern Admin', 'admin'),
    ('16f00000-0000-0000-0000-000000000006'::uuid, 's16f-student2@epicenter-test.dev', 'Finn Student', 'student')
  ) as t(id, email, full_name, role) loop
    if not exists (select 1 from auth.users where id = r.id) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
      values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
        extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(), now(), now(),
        '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name, 'role', case when r.role = 'parent' then 'student' else r.role end), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
    end if;
  end loop;
  -- Parents can't sign up without an invite, so the role is set here, acting as
  -- this file's own administrator (the users guard lets an admin change a role).
  perform set_config('request.jwt.claims', '{"sub":"16f00000-0000-0000-0000-000000000005","role":"authenticated"}', true);
  update public.users set role = 'parent' where id in ('16f00000-0000-0000-0000-000000000003', '16f00000-0000-0000-0000-000000000004') and role <> 'parent';
  perform set_config('request.jwt.claims', '', true);
end $$;
insert into public.student_profiles (user_id, grade, subjects, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('16f00000-0000-0000-0000-000000000002', 12, '["Physics HL"]', '16f00000-0000-0000-0000-000000000001', now(), 7, now()),
       ('16f00000-0000-0000-0000-000000000006', 11, '["Biology HL"]', '16f00000-0000-0000-0000-000000000001', now(), 7, now())
on conflict (user_id) do nothing;
update public.users set product_tour_completed_at = now() where id in ('16f00000-0000-0000-0000-000000000001', '16f00000-0000-0000-0000-000000000005') and product_tour_completed_at is null;
insert into public.roadmap_milestones (id, student_id, title, template_source)
values ('16f00000-0000-0000-0000-0000000000a1', '16f00000-0000-0000-0000-000000000002', 'S16F milestone', 'manual'),
       ('16f00000-0000-0000-0000-0000000000a2', '16f00000-0000-0000-0000-000000000006', 'S16F milestone', 'manual')
on conflict (id) do nothing;
insert into public.parent_links (parent_id, student_id) values
  ('16f00000-0000-0000-0000-000000000003', '16f00000-0000-0000-0000-000000000002'),
  ('16f00000-0000-0000-0000-000000000004', '16f00000-0000-0000-0000-000000000002')
on conflict do nothing;
insert into public.parent_consents (parent_id, student_id, version)
select '16f00000-0000-0000-0000-000000000003', '16f00000-0000-0000-0000-000000000002', t.version from public.consent_texts t
where t.active and not exists (select 1 from public.parent_consents c where c.parent_id = '16f00000-0000-0000-0000-000000000003'
  and c.student_id = '16f00000-0000-0000-0000-000000000002' and c.version = t.version and c.withdrawn_at is null);
-- Settings start at the defaults (all on) for every fixture.
delete from public.notification_settings where user_id::text like '16f00000-%';
