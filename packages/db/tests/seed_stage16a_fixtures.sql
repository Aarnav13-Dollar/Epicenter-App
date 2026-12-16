-- Stage 16 Agent A fixtures (@epicenter-test.dev only). Idempotent.
-- Documents and transcripts: two students, their own counsellor, a linked
-- parent with current consent. Student 2 is on rls-counsellor2's caseload, so
-- the A counsellor is "a counsellor of another caseload" for them.
do $$
declare r record;
begin
  for r in select * from (values
    ('16a00000-0000-0000-0000-000000000001'::uuid, 's16a-student1@epicenter-test.dev', 'Docs Student One', 'student'),
    ('16a00000-0000-0000-0000-000000000002'::uuid, 's16a-student2@epicenter-test.dev', 'Docs Student Two', 'student'),
    ('16a00000-0000-0000-0000-000000000003'::uuid, 's16a-counsellor@epicenter-test.dev', 'Docs Counsellor', 'counsellor'),
    ('16a00000-0000-0000-0000-000000000004'::uuid, 's16a-parent@epicenter-test.dev', 'Docs Parent', 'parent')
  ) as t(id, email, full_name, role) loop
    if exists (select 1 from auth.users where id = r.id) then continue; end if;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
      extensions.crypt('Test-Passw0rd!', extensions.gen_salt('bf')), now(), now(), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', r.full_name, 'role', r.role), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), r.id, r.id::text, jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
    -- Sign-up metadata cannot grant staff or parent roles, so replace the new row.
    delete from public.users where id = r.id;
    insert into public.users (id, email, full_name, role) values (r.id, r.email, r.full_name, r.role);
  end loop;
end $$;
insert into public.student_profiles (user_id, grade, subjects, assigned_counsellor_id, onboarding_completed_at, onboarding_current_step, product_tour_completed_at)
values ('16a00000-0000-0000-0000-000000000001', 11, '["Physics HL","Economics SL"]', '16a00000-0000-0000-0000-000000000003', now(), 7, now()),
       ('16a00000-0000-0000-0000-000000000002', 11, '["History HL"]', '44444444-4444-4444-4444-444444444444', now(), 7, now())
on conflict (user_id) do nothing;
update public.users set product_tour_completed_at = now() where id in ('16a00000-0000-0000-0000-000000000003', '16a00000-0000-0000-0000-000000000004') and product_tour_completed_at is null;
insert into public.parent_links (parent_id, student_id) values ('16a00000-0000-0000-0000-000000000004', '16a00000-0000-0000-0000-000000000001')
on conflict do nothing;
insert into public.parent_consents (parent_id, student_id, version)
select '16a00000-0000-0000-0000-000000000004', '16a00000-0000-0000-0000-000000000001', t.version from public.consent_texts t
where t.active and not exists (select 1 from public.parent_consents c where c.parent_id = '16a00000-0000-0000-0000-000000000004'
  and c.student_id = '16a00000-0000-0000-0000-000000000001' and c.version = t.version and c.withdrawn_at is null);
