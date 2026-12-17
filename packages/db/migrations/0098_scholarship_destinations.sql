-- Stage 17 Agent B: where an external scheme (university_id null) can be used.
-- Additive, nullable: the Agent C contract is unchanged.
-- null = destination not stated: the engine lists such a scheme once, as an
-- external route, never against every university. A university-tied row leaves it null.
alter table public.scholarships add column destination_countries text[];
comment on column public.scholarships.destination_countries is
  'Stage 17. External schemes only: countries (as universities.country) where the award can be used. null = not stated.';
