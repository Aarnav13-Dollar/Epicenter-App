-- Stage 15 demo data (fictional). Idempotent. Answers are given as each student,
-- through the real scoring function, exactly as the app does it.
do $$
declare r record; att uuid; it record; ans jsonb;
begin
 for r in select * from (values
  ('7c974143-f85c-4cce-91ed-be69050f1629'::uuid, '{"setting":"big_city","size":"large","region":"uk","climate":"mild","teaching":"discussion","breadth":"single","budget":"under_30k","social":"societies","venture":"want","work":"internships","initiative":4,"risk_taking":4}'::jsonb,
   '{"Language A: Language and Literature SL":6,"French ab initio SL":6,"Economics HL":6,"History HL":6,"Mathematics: Analysis and Approaches HL":6,"Environmental Systems and Societies SL":6}'::jsonb, 38,
   '[{"t":"Best Delegate, Bangalore Youth Model UN","l":"national","d":"2026-08-22","x":"Awarded for a resolution on urban transport."},{"t":"School Economics essay prize","l":"school","d":"2026-03-14","x":"On vegetable prices across three markets."}]'::jsonb),
  ('b1533d68-29f5-43d6-8786-55aed72edc3f', '{"setting":"mid_city","size":"small","region":"uk","climate":"any","teaching":"discussion","breadth":"single","budget":"under_45k","social":"arts","venture":"no","work":"internships","initiative":4,"risk_taking":2}',
   '{"Language A: Language and Literature SL":6,"Spanish ab initio SL":6,"Psychology SL":7,"Biology HL":7,"Chemistry HL":6,"Mathematics: Analysis and Approaches HL":6}', null,
   '[{"t":"Arangetram, Bharatanatyam","l":"national","d":"2025-07-12","x":null},{"t":"Biology subject prize, Grade 11","l":"school","d":"2026-05-20","x":null}]'),
  ('177b75e8-ae6a-41f9-930f-ec271d7177cb', '{"setting":"campus_town","size":"large","region":"anywhere","climate":"cold","teaching":"independent","breadth":"single","budget":"under_30k","social":"close","venture":"maybe","work":"internships","initiative":5,"risk_taking":3}',
   '{"Language A: Language and Literature SL":6,"French ab initio SL":7,"Economics SL":7,"Physics HL":7,"Computer Science HL":7,"Mathematics: Analysis and Approaches HL":7}', null,
   '[{"t":"Third place, South Zone collegiate-style programming contest","l":"national","d":"2026-02-08","x":"Team captain."},{"t":"FTC robotics regional finalist","l":"national","d":"2025-12-06","x":null}]')) as t(id, life, grades, ib, ach) loop
  if not exists (select 1 from public.assessment_attempts where student_id = r.id and assessment_id = 'university_life-v1') then
   perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
   insert into public.assessment_attempts (student_id, assessment_id) values (r.id, 'university_life-v1') returning id into att;
   for it in select i.id, i.section, k.points from public.assessment_items i left join public.assessment_item_keys k on k.item_id = i.id where i.assessment_id = 'university_life-v1' loop
    insert into public.assessment_responses (attempt_id, item_id, value) values (att, it.id, case when it.points is null then r.life ->> it.section else (select e.key from jsonb_each_text(it.points) e where e.value = r.life ->> it.section limit 1) end);
   end loop;
   perform public.complete_assessment(att);
   perform set_config('request.jwt.claims', '', true);
  end if;
  update public.student_profiles set predicted_grades = r.grades, test_scores = case when r.ib is null then test_scores else test_scores || jsonb_build_object('IB Predicted', r.ib) end where user_id = r.id;
  insert into public.achievements (student_id, title, level, achieved_on, description)
  select r.id, a ->> 't', a ->> 'l', (a ->> 'd')::date, a ->> 'x' from jsonb_array_elements(r.ach) a where not exists (select 1 from public.achievements x where x.student_id = r.id and x.title = a ->> 't');
 end loop;
end $$;
-- The fictional demo parent agrees to the new text, and the counsellor has released Aniruddh's Compass to the family.
insert into public.parent_consents (parent_id, student_id, version) select 'e0000000-0000-0000-0000-00000000d002','7c974143-f85c-4cce-91ed-be69050f1629','2026-12-v1' where exists (select 1 from public.users where id = 'e0000000-0000-0000-0000-00000000d002') and not exists (select 1 from public.parent_consents where parent_id = 'e0000000-0000-0000-0000-00000000d002' and version = '2026-12-v1');
update public.compass_releases r set family_released = true where student_id = '7c974143-f85c-4cce-91ed-be69050f1629' and version = (select max(version) from public.compass_releases where student_id = r.student_id);
