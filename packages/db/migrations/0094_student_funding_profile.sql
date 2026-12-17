-- Stage 17 Agent B: funding-aware recommendations, student side.
-- Additive only. Decision: ../os/wiki/decisions/2026-12-17-funding-aware-recommendations.md
--
-- These live on student_profiles, so the existing RLS applies unchanged:
-- the student reads and edits their own row; their counsellor, head and admin
-- can read it (sp_select / sp_update). Parents have no student_profiles policy.
--
-- career_goal: the existing career_interest column IS the career goal (one fact,
-- one column); the engine reads it as FitStudent.careerGoal. SAT/ACT stay in
-- test_scores (Stage 11), keys "SAT" and "ACT".
alter table public.student_profiles
  -- Country names as in universities.country ("India", "United States", ...)
  -- plus the statuses 'US green card', 'UK settled status', 'OCI'. Empty = unknown.
  add column citizenships text[] not null default '{}',
  -- Country of residence (a country name). Null = unknown.
  add column residency text,
  -- Annual household income, USD-equivalent bands. Null = not answered (unknown).
  -- 'prefer_not_to_say' is an answer, and the engine treats it as unknown for
  -- income-capped schemes without asking again.
  add column family_income_band text,
  add column prestige_priority text;

alter table public.student_profiles
  add constraint sp_citizenships_sane check (
    cardinality(citizenships) <= 6
    and array_position(citizenships, null) is null
    and array_position(citizenships, '') is null),
  add constraint sp_residency_sane check (residency is null or length(btrim(residency)) between 2 and 80),
  add constraint sp_family_income_band_check check (family_income_band in (
    'under_10k', '10k_30k', '30k_60k', '60k_100k', '100k_200k', 'over_200k', 'prefer_not_to_say')),
  add constraint sp_prestige_priority_check check (prestige_priority in ('low', 'medium', 'high'));

comment on column public.student_profiles.citizenships is
  'Stage 17. Country names as in universities.country, plus US green card / UK settled status / OCI. Empty = unknown.';
comment on column public.student_profiles.family_income_band is
  'Stage 17. Annual household income band (USD equivalent), or prefer_not_to_say. Null = not answered. Counsellor-visible, never parent-visible.';
comment on column public.student_profiles.prestige_priority is 'Stage 17. low | medium | high. Null = not answered (engine treats as medium).';
