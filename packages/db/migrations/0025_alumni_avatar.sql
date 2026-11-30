-- Stage 12B section B: a slot for real photos later. Additive, nullable.
alter table public.alumni_profiles add column if not exists avatar_url text;
