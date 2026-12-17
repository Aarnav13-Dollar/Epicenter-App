-- Stage 17 Agent B: verified institutional aid policy (Agent C fills it).
-- A null boolean = unverified. Each fact carries its own source and evidence.
create table public.university_aid_policy (
  university_id uuid primary key references public.universities (id) on delete cascade,
  need_blind_international boolean,
  need_blind_international_source_url text,
  need_blind_international_evidence text,
  meets_full_need_international boolean,
  meets_full_need_international_source_url text,
  meets_full_need_international_evidence text,
  meets_full_need_domestic boolean,
  meets_full_need_domestic_source_url text,
  meets_full_need_domestic_evidence text,
  checked_on date not null,
  -- A verified answer must cite its page.
  constraint uap_nbi_sourced check (need_blind_international is null or (need_blind_international_source_url is not null and need_blind_international_evidence is not null)),
  constraint uap_mfni_sourced check (meets_full_need_international is null or (meets_full_need_international_source_url is not null and meets_full_need_international_evidence is not null)),
  constraint uap_mfnd_sourced check (meets_full_need_domestic is null or (meets_full_need_domestic_source_url is not null and meets_full_need_domestic_evidence is not null))
);
comment on table public.university_aid_policy is
  'Stage 17. Need-blind / meets-full-need facts from official pages. Null = unverified. Read-only to app roles.';

alter table public.university_aid_policy enable row level security;
create policy uap_select on public.university_aid_policy for select to authenticated using (true);
revoke all on public.university_aid_policy from anon;
