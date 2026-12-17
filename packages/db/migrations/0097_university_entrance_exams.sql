-- Stage 17 Agent B: verified entrance exams (JEE for IIT, CLAT for NLSIU, ETH's exam...).
-- Array of { exam, required_for, source_url, evidence, checked_on }. Empty = none verified.
-- university_profiles keeps its RLS (select to authenticated; writes service-only).
alter table public.university_profiles
  add column entrance_exams jsonb not null default '[]',
  add constraint up_entrance_exams_array check (jsonb_typeof(entrance_exams) = 'array');
comment on column public.university_profiles.entrance_exams is
  'Stage 17. [{exam, required_for, source_url, evidence, checked_on}] from official pages only.';
