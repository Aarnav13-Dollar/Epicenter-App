-- Stage 12B section A: depth for the university detail page. Additive only.
-- Nothing here is AI-generated except ai_summary, which is phrased from these
-- verified fields and shown with the AI badge.
alter table public.university_profiles
  add column if not exists institution_type text,
  add column if not exists founded_year smallint,
  add column if not exists graduation_rate numeric,
  add column if not exists median_salary numeric,
  add column if not exists international_pct numeric,
  add column if not exists rankings jsonb not null default '[]',
  add column if not exists ranking_history jsonb not null default '[]',
  add column if not exists acceptance_history jsonb not null default '[]',
  add column if not exists sat_range jsonb not null default '[]',
  add column if not exists act_range jsonb not null default '[]',
  add column if not exists cost_breakdown jsonb not null default '[]',
  add column if not exists net_price jsonb,
  add column if not exists popular_majors jsonb not null default '[]',
  add column if not exists ib_by_course jsonb not null default '[]',
  add column if not exists required_documents jsonb not null default '[]',
  add column if not exists social_links jsonb not null default '{}',
  add column if not exists ai_summary text;
