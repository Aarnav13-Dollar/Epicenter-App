-- Graduates Archive: the graduate's story as one structured record (IB results,
-- applications and outcomes, activities, research, milestones, the shared
-- counsellor note and a "what worked" takeaway). Same table, same RLS: staff of
-- the school only. is_demo marks fictional rows so they can be told apart and
-- cleared without touching real ones.
alter table public.graduates
  add column record jsonb not null default '{}'::jsonb check (jsonb_typeof(record) = 'object'),
  add column is_demo boolean not null default false;
