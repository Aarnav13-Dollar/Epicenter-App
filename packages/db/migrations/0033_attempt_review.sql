-- Stage 15 A1: a student reviews their own finished attempts. Keys stay
-- unreadable: the functions return whether an answer was right, never the key.
create or replace function public.attempt_marks(target uuid) returns table (item_id text, correct boolean)
  language sql stable security definer set search_path = '' as $$
  select i.id, coalesce((k.points ->> r.value)::numeric, 0) > 0
  from public.assessment_attempts a
  join public.assessments t on t.id = a.assessment_id and t.kind = 'timed_choice'
  join public.assessment_items i on i.assessment_id = a.assessment_id
  join public.assessment_item_keys k on k.item_id = i.id
  left join public.assessment_responses r on r.item_id = i.id and r.attempt_id = a.id
  where a.id = target and a.status = 'complete'
    and (a.student_id = auth.uid() or public.counsels_student(a.student_id) or public.is_head());
$$;
-- Results per attempt, for the student. Emotional stability is measured because
-- the instrument is used whole, and is shown to nobody.
create or replace function public.my_attempt_results() returns table (attempt_id uuid, assessment_key text, scores jsonb)
  language sql stable security definer set search_path = '' as $$
  select r.attempt_id, r.assessment_key, r.scores - 'emotional_stability'
  from public.assessment_results r where r.student_id = auth.uid();
$$;
revoke execute on function public.attempt_marks(uuid), public.my_attempt_results() from public, anon;
grant execute on function public.attempt_marks(uuid), public.my_attempt_results() to authenticated;
