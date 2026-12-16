-- Stage 16 Agent E: a natural key for the university importer
-- (packages/db/seed/universities/import.mjs), so its upserts are idempotent:
-- `on conflict ((lower(name)))`. All 402 existing names are already distinct
-- (checked 16 Dec 2026). Additive.
create unique index if not exists universities_name_lower_key on public.universities (lower(name));
