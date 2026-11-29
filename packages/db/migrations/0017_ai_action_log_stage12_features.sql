-- Stage 12: allow two new AI features in the audit log. NOT purely additive:
-- Postgres cannot widen a CHECK in place, so this drops and recreates it in one
-- transaction. Every previously valid value stays valid; no rows change.
begin;
alter table public.ai_action_log drop constraint ai_action_log_feature_check;
alter table public.ai_action_log add constraint ai_action_log_feature_check check (feature in (
  'clean_up', 'nudge', 'digest', 'risk_flag', 'reassignment_snapshot',
  'stalled_alert', 'essay_feedback', 'checklist_extraction', 'meeting_prep',
  'onboarding_extraction', 'university_recommendation', 'meeting_transcription'
));
commit;
