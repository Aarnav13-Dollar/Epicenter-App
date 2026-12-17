-- Stage 17 Agent B: verified scholarship reference data (Agent C fills it).
-- Facts only from official pages: every row carries source_url, evidence, checked_on.
-- Contract shared with Agent C: never rename or remove these columns.
create table public.scholarships (
  id uuid primary key default gen_random_uuid(),
  -- null = external scheme (government / foundation)
  university_id uuid null references public.universities (id) on delete cascade,
  provider text not null,
  name text not null,
  kind text not null check (kind in ('need', 'merit', 'need_and_merit')),
  amount_text text,
  amount_value numeric,
  amount_currency text,
  deadline_text text,
  deadline date,
  min_ib integer,
  min_sat integer,
  citizenships_allowed text[],               -- null = any citizenship
  citizenships_excluded text[] not null default '{}',
  residency_required text[],                 -- null = no residency rule
  income_cap numeric,
  income_cap_currency text,
  subjects text[],
  gender text,
  regions text[],
  eligibility_notes text,
  source_url text not null,
  evidence text not null,
  checked_on date not null,
  created_at timestamptz not null default now()
);
comment on table public.scholarships is
  'Stage 17. Verified scholarships. Official pages only (source_url + evidence + checked_on). Never AI-generated. Read-only to app roles.';
create index scholarships_university_idx on public.scholarships (university_id);

alter table public.scholarships enable row level security;
-- Reference data, the same for every signed-in user. No insert/update/delete
-- policy: writes only through migrations / the service role.
create policy sch_select on public.scholarships for select to authenticated using (true);
revoke all on public.scholarships from anon;
