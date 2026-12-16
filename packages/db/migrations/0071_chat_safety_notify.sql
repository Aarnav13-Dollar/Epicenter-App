-- Stage 16, Agent D: tell the counsellor when an Ask Epicenter conversation is
-- flagged as a safety case, so it isn't waiting unseen on the student's page.
-- In the database (not the route) because a student can't write another user's
-- notification under RLS, and because it must happen whatever path wrote the
-- message. No message text goes into the notification; the counsellor reads the
-- conversation on the student's Overview, under RLS.
-- One notification when a conversation is first flagged, and one more if it
-- later becomes urgent.

create or replace function public.chat_safety_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  counsellor uuid;
  student_name text;
begin
  if not new.flagged then return null; end if;
  if old.flagged and not (new.flag_level = 'urgent' and old.flag_level is distinct from 'urgent') then return null; end if;
  select sp.assigned_counsellor_id into counsellor from public.student_profiles sp where sp.user_id = new.student_id;
  if counsellor is null then return null; end if;
  select coalesce(nullif(u.full_name, ''), 'A student') into student_name from public.users u where u.id = new.student_id;
  insert into public.notifications (user_id, type, title, body, cta_label, cta_href)
  values (counsellor, 'chat_safety',
    case when new.flag_level = 'urgent' then student_name || ' may need urgent support' else student_name || ' may need support' end,
    'A message to Ask Epicenter sounded like they may not be okay. They were pointed to you and a trusted adult. Read the conversation on their Overview.',
    'Open Overview', '/counsellor/students/' || new.student_id::text);
  return null;
end $$;
revoke execute on function public.chat_safety_notify() from public, anon, authenticated;

create trigger chat_conversations_safety_notify after update of flagged, flag_level on public.chat_conversations
  for each row execute function public.chat_safety_notify();
