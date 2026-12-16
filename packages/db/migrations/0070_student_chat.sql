-- Stage 16, Agent D (item 9): "Ask Epicenter", the student chat assistant.
--
-- Conversations and messages belong to the student and are visible to them.
-- A counsellor (their own caseload) or the head sees a conversation ONLY once it
-- is flagged as a safety case, which happens when a message of kind 'safety' is
-- inserted (trigger below). Nobody can unflag, edit or delete: there are no
-- update or delete policies. The daily request limit is enforced here, in the
-- database, not only in the route handler.

create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  flagged boolean not null default false,
  flag_level text check (flag_level in ('concern', 'urgent')),
  flagged_at timestamptz,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index chat_conversations_student_idx on public.chat_conversations (student_id, last_message_at desc);
create index chat_conversations_flagged_idx on public.chat_conversations (student_id) where flagged;

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  student_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  role text not null check (role in ('student', 'assistant')),
  -- student: question | safety. assistant: answer | help | not_found | refusal | support | limit.
  kind text not null check (kind in ('question', 'safety', 'answer', 'help', 'not_found', 'refusal', 'support', 'limit')),
  safety_level text check (safety_level in ('concern', 'urgent')),
  content text not null check (char_length(content) between 1 and 6000),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  suggestions jsonb not null default '[]'::jsonb check (jsonb_typeof(suggestions) = 'array'),
  ai_used boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chat_messages_student_length check (role <> 'student' or char_length(content) <= 1000),
  constraint chat_messages_kind_role check (
    (role = 'student' and kind in ('question', 'safety')) or
    (role = 'assistant' and kind in ('answer', 'help', 'not_found', 'refusal', 'support', 'limit'))),
  constraint chat_messages_safety_level check ((kind = 'safety') = (safety_level is not null)),
  constraint chat_messages_ai_role check (role = 'assistant' or not ai_used)
);
create index chat_messages_conversation_idx on public.chat_messages (conversation_id, created_at);
create index chat_messages_daily_idx on public.chat_messages (student_id, created_at) where role = 'student';

-- One place for the limit. Safety messages never count and are never refused.
create or replace function public.chat_daily_limit() returns integer
language sql immutable set search_path = '' as $$ select 30 $$;

create or replace function public.chat_today_ist() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- Questions the signed-in student has left today (RLS-scoped: their own rows).
create or replace function public.chat_requests_left() returns integer
language sql stable security invoker set search_path = '' as $$
  select greatest(0, public.chat_daily_limit() - count(*)::integer)
  from public.chat_messages m
  where m.student_id = (select auth.uid()) and m.role = 'student' and m.kind = 'question'
    and (m.created_at at time zone 'Asia/Kolkata')::date = public.chat_today_ist();
$$;

create or replace function public.chat_messages_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  if not exists (select 1 from public.chat_conversations c where c.id = new.conversation_id and c.student_id = new.student_id) then
    raise exception 'chat message must belong to its own conversation';
  end if;
  if new.role = 'student' and new.kind = 'question' then
    -- Serialise one student's inserts so two parallel requests can't both pass the count.
    perform pg_advisory_xact_lock(hashtextextended('chat_limit:' || new.student_id::text, 0));
    select count(*) into used from public.chat_messages m
     where m.student_id = new.student_id and m.role = 'student' and m.kind = 'question'
       and (m.created_at at time zone 'Asia/Kolkata')::date = public.chat_today_ist();
    if used >= public.chat_daily_limit() then
      raise exception 'CHAT_DAILY_LIMIT' using errcode = 'P0001', hint = 'The daily question limit for Ask Epicenter is reached.';
    end if;
  end if;
  new.created_at := now();
  return new;
end $$;
create trigger chat_messages_before_insert before insert on public.chat_messages
  for each row execute function public.chat_messages_before_insert();

-- Flags the conversation on a safety message, and keeps last_message_at fresh.
create or replace function public.chat_messages_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_conversations c set
    last_message_at = new.created_at,
    flagged = c.flagged or new.kind = 'safety',
    flagged_at = case when new.kind = 'safety' then coalesce(c.flagged_at, new.created_at) else c.flagged_at end,
    flag_level = case
      when new.kind <> 'safety' then c.flag_level
      when c.flag_level = 'urgent' or new.safety_level = 'urgent' then 'urgent'
      else 'concern' end
  where c.id = new.conversation_id;
  return null;
end $$;
create trigger chat_messages_after_insert after insert on public.chat_messages
  for each row execute function public.chat_messages_after_insert();

revoke execute on function public.chat_messages_before_insert() from public, anon, authenticated;
revoke execute on function public.chat_messages_after_insert() from public, anon, authenticated;
revoke execute on function public.chat_requests_left() from public, anon;
grant execute on function public.chat_requests_left() to authenticated;

alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

-- Students: their own. Staff: only flagged conversations of students they counsel (or the head).
create policy cc_select on public.chat_conversations for select to authenticated
  using (student_id = (select auth.uid())
    or (flagged and (student_id in (select public.my_caseload_ids()) or (select public.is_head()))));
create policy cc_insert on public.chat_conversations for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.my_role()) = 'student'
    and not flagged and flag_level is null and flagged_at is null);

create policy cm_select on public.chat_messages for select to authenticated
  using (student_id = (select auth.uid())
    or ((student_id in (select public.my_caseload_ids()) or (select public.is_head()))
        and conversation_id in (select c.id from public.chat_conversations c where c.flagged)));
create policy cm_insert on public.chat_messages for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.my_role()) = 'student');
