-- Stage 11 Prompt 11.2: a real, worldwide universities reference table, so the
-- Add University / Suggest a University dialogs can offer a searchable
-- dropdown instead of free text. Seeded from the Hipo/university-domains-list
-- open dataset (0015_universities_data.sql) — not hand-typed, not a live
-- third-party API call per keystroke. Read-only reference data: every
-- authenticated user (student or counsellor) can select from it; nothing
-- writes to it outside migrations/seeding, so there is no insert/update/
-- delete policy, matching the service_role-only write pattern used for other
-- reference data in this app.

create extension if not exists pg_trgm with schema extensions;

create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null,
  domain text,
  web_page text
);
comment on table public.universities is
  'Worldwide university reference data (Hipo/university-domains-list). Read-only to app roles.';

-- Trigram index: the combobox does `ilike '%query%'`, which a plain btree
-- index can't accelerate (no leading-anchor). GIN + pg_trgm makes that fast
-- at 10k+ rows.
create index universities_name_trgm_idx on public.universities
  using gin (name extensions.gin_trgm_ops);
create index universities_country_idx on public.universities (country);

-- Distinct country list for the combobox's country filter, without pulling
-- and de-duping all 10k+ rows client-side on every render.
create view public.university_countries
  with (security_invoker = true) as
  select distinct country from public.universities order by country;

alter table public.universities enable row level security;

create policy universities_select on public.universities for select to authenticated
  using (true);
