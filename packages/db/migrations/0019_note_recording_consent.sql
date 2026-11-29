-- Stage 12 item 2: the counsellor's confirmation that the student was told and
-- agreed to recording, stored with the note. Audio and transcripts have no
-- column on purpose: neither is ever persisted. Additive, nullable.
alter table public.notes
  add column if not exists recording_consent_at timestamptz,
  add column if not exists recording_consent_by uuid references public.users (id) on delete set null;
create index if not exists notes_recording_consent_by_idx on public.notes (recording_consent_by);
