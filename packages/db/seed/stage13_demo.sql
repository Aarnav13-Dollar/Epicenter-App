-- Stage 13 demo data (fictional). Passwords are not stored: first run
--   select set_config('demo.pw_admin','…',false), set_config('demo.pw_parent','…',false);
-- Then build and release each Compass, and the report, in the app.
do $$
declare r record; att uuid; a text; s record; it record;
 story_a text[] := array['Working out why prices change. I once tracked vegetable prices at three markets near my house for two months and made a map of where they jumped.','Why some neighbourhoods in Bangalore get buses every ten minutes and others wait an hour. It decides which school and which job you can reach.','Weekend maths tutoring. I rebuilt the worksheets after looking at which questions each child kept getting wrong, and it worked better than explaining harder.','Data stories in newspapers, and city maps. I make small charts about things I notice.','I used to think people were poor because of bad choices. Tutoring at the government school changed that. The children are sharp and the system around them is not.','A city, with people, but also with data. Not a trading floor.','Economics, because it explains how decisions change people''s lives. My interest is public policy more than business.'];
 story_b text[] := array['Reading about how proteins fold, and baking, which is the same patience with better results.','Why some antibiotics stop working so quickly.','My NCBS attachment. I repeated one assay nine times until I understood the error, and I liked that more than the result.','Science journalism. I edit Helix and rewrite articles so a Grade 8 student can follow them.','I changed my mind about biology being memorisation when I saw a lab argue about evidence.','A lab, with a small team.','Biochemistry, because it is where chemistry starts to explain living things.'];
 story_c text[] := array['Debugging. Hours go.','Making software that does not break when the network is bad.','Our robotics autonomous routine, because I wrote the state machine and it finally held up at a competition.','Kernel source code, and pull requests to Python tooling.','I used to rewrite everything. Reviewing other people''s code taught me to change less.','A team building systems people depend on.','Computer Science, since I first broke and fixed my own Linux install.'];
begin
 for r in select * from (values
  ('7c974143-f85c-4cce-91ed-be69050f1629'::uuid, '{"R":5,"I":9,"A":3,"S":8,"E":2,"C":3}'::jsonb, '{"extraversion":3,"agreeableness":4,"conscientiousness":3,"emotional_stability":3,"intellect":5}'::jsonb, '{"verbal":3,"numerical":4,"matrix":4,"spatial":2}'::jsonb, 'a'),
  ('b1533d68-29f5-43d6-8786-55aed72edc3f', '{"R":5,"I":10,"A":5,"S":5,"E":1,"C":3}', '{"extraversion":2,"agreeableness":4,"conscientiousness":5,"emotional_stability":3,"intellect":4}', '{"verbal":4,"numerical":3,"matrix":4,"spatial":3}', 'b'),
  ('177b75e8-ae6a-41f9-930f-ec271d7177cb', '{"R":7,"I":9,"A":2,"S":2,"E":3,"C":6}', '{"extraversion":2,"agreeableness":3,"conscientiousness":4,"emotional_stability":3,"intellect":5}', '{"verbal":2,"numerical":4,"matrix":4,"spatial":3}', 'c')) as t(id, i, p, g, st) loop
  if exists (select 1 from public.assessment_attempts where student_id = r.id) then continue; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
  foreach a in array array['interests-v1','personality-v1','reasoning-v1','story-v1'] loop
   insert into public.assessment_attempts (student_id, assessment_id) values (r.id, a) returning id into att;
   for it in select i.*, k.scale, k.points, row_number() over (partition by i.section order by i.position) n from public.assessment_items i left join public.assessment_item_keys k on k.item_id = i.id where i.assessment_id = a loop
    insert into public.assessment_responses (attempt_id, item_id, value) values (att, it.id, case a
     when 'interests-v1' then case when it.n <= (r.i ->> it.scale)::int then 'yes' else 'no' end
     when 'personality-v1' then (select e.key from jsonb_each_text(it.points) e where e.value = r.p ->> it.scale)
     when 'reasoning-v1' then case when it.n <= (r.g ->> it.scale)::int then (select e.key from jsonb_each_text(it.points) e) else (select x ->> 'value' from jsonb_array_elements(it.options) x where not it.points ? (x ->> 'value') limit 1) end
     else case r.st when 'a' then story_a[it.n] when 'b' then story_b[it.n] else story_c[it.n] end end);
   end loop;
   perform public.complete_assessment(att);
  end loop;
 end loop;
 perform set_config('request.jwt.claims', '', true);
 for s in select * from (values ('e0000000-0000-0000-0000-00000000d001'::uuid,'epicenter.admin@indusdemo.test','Epicenter Admin','epicenter_admin',current_setting('demo.pw_admin')), ('e0000000-0000-0000-0000-00000000d002','parent.kulkarni@indusdemo.test','Meera Kulkarni','parent',current_setting('demo.pw_parent'))) as t(id,email,name,role,pw) loop
  if exists (select 1 from auth.users where id = s.id) then continue; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', s.id, 'authenticated', 'authenticated', s.email, extensions.crypt(s.pw, extensions.gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', s.name), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values (gen_random_uuid(), s.id, s.id::text, jsonb_build_object('sub', s.id::text, 'email', s.email, 'email_verified', true), 'email', now(), now(), now());
  delete from public.users where id = s.id;
  insert into public.users (id, email, full_name, role, school_id) values (s.id, s.email, s.name, s.role, case when s.role = 'parent' then '5c000000-0000-0000-0000-000000000001'::uuid end);
 end loop;
 insert into public.parent_links (parent_id, student_id) values ('e0000000-0000-0000-0000-00000000d002','7c974143-f85c-4cce-91ed-be69050f1629') on conflict do nothing;
 insert into public.parent_consents (parent_id, student_id, version) select 'e0000000-0000-0000-0000-00000000d002','7c974143-f85c-4cce-91ed-be69050f1629','2026-11-v1' where not exists (select 1 from public.parent_consents where parent_id = 'e0000000-0000-0000-0000-00000000d002');
 insert into public.notes (student_id, author_id, visibility, type, raw_text, final_text) select '7c974143-f85c-4cce-91ed-be69050f1629','94e69b4b-9b33-4327-acb0-27daeeef3a36','family','meeting', x, x from (values ('Aniruddh has made a thoughtful start. He has an exploratory list, can explain clearly why he wants to study Economics, and plans to sit the SAT in March. Over the December break, the most useful thing at home is time for his reading and one essay.'), ('We will meet again in January to look at Term 1 results together. Nothing needs deciding about universities before then.')) v(x)
  where not exists (select 1 from public.notes where student_id = '7c974143-f85c-4cce-91ed-be69050f1629' and visibility = 'family');
end $$;
