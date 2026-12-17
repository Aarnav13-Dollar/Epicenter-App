-- Stage 17, Phase 0 (Aarnav, 17 Dec): a safety message gives the student a route
-- (counsellor or trusted adult, 112, Tele-MANAS 14416, the school contact) and
-- nothing else. The conversation is NOT flagged and the counsellor is NOT
-- notified; the student chooses whether to reach out.
-- TODO(safeguarding-lead): review before pilot.
--
-- Removes Stage 16's automatic flag (0070 trigger), the counsellor notification
-- (0071/0072) and staff read access to flagged chats. The flag columns stay (no
-- data loss; a later stage may drop them) but are always false from now on.

drop trigger if exists chat_conversations_safety_notify on public.chat_conversations;
drop function if exists public.chat_safety_notify();

-- Keep last_message_at fresh; never flag.
create or replace function public.chat_messages_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_conversations c set last_message_at = new.created_at where c.id = new.conversation_id;
  return null;
end $$;
revoke execute on function public.chat_messages_after_insert() from public, anon, authenticated;

-- Existing flags no longer mean anything and must not grant staff access.
update public.chat_conversations set flagged = false, flag_level = null, flagged_at = null where flagged or flag_level is not null or flagged_at is not null;

-- Conversations and messages are the student's own, and only theirs.
drop policy if exists cc_select on public.chat_conversations;
create policy cc_select on public.chat_conversations for select to authenticated
  using (student_id = (select auth.uid()));
drop policy if exists cm_select on public.chat_messages;
create policy cm_select on public.chat_messages for select to authenticated
  using (student_id = (select auth.uid()));

-- Nothing can set a flag again, even through a future insert path.
alter table public.chat_conversations add constraint chat_conversations_never_flagged
  check (not flagged and flag_level is null and flagged_at is null) not valid;
alter table public.chat_conversations validate constraint chat_conversations_never_flagged;

comment on column public.chat_conversations.flagged is 'Unused since Stage 17 (always false): safety replies give the student a route; nothing is flagged.';
