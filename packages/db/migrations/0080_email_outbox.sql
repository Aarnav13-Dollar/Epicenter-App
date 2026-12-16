-- Stage 16 Agent F (item 12): email outbox, per-user notification settings and
-- signed unsubscribe links. Additive.
--
-- Every email is written to public.email_outbox first. packages/notify then
-- delivers queued rows: in dev mode (no EMAIL_PROVIDER) it only logs them and
-- marks them 'logged'; with EMAIL_PROVIDER=resend + RESEND_API_KEY it sends.
-- No end user can insert into the outbox: rows come only from the
-- SECURITY DEFINER functions below (reminders, digest, report approval).
--
-- Secrets live in epicenter_private, a schema PostgREST does not expose and no
-- client role can use: the unsubscribe HMAC key (generated here, never in the
-- repo) and the hash of the cron token (set by an administrator).

create schema if not exists epicenter_private;
revoke all on schema epicenter_private from public, anon, authenticated;

create table epicenter_private.automation_config (
  id boolean primary key default true check (id),
  -- The scheduled triggers (pg_cron, Vercel cron) do nothing until an
  -- administrator turns this on. Manual runs by an admin or head are not gated.
  enabled boolean not null default false,
  cron_token_hash text,
  unsubscribe_key bytea not null default extensions.gen_random_bytes(32),
  updated_at timestamptz not null default now()
);
insert into epicenter_private.automation_config default values on conflict do nothing;
revoke all on epicenter_private.automation_config from public, anon, authenticated;

create table public.notification_settings (
  user_id uuid primary key references public.users (id) on delete cascade,
  in_app_reminders boolean not null default true,
  email_reminders boolean not null default true,
  email_digest boolean not null default true,
  email_reports boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy ns_select on public.notification_settings for select to authenticated using (user_id = (select auth.uid()));
create policy ns_insert on public.notification_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy ns_update on public.notification_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  to_email text not null,
  -- 'essential' emails skip settings and carry no unsubscribe link.
  category text not null check (category in ('reminder', 'digest', 'report', 'essential')),
  subject text not null check (length(subject) between 1 and 200),
  body_text text not null check (length(body_text) between 1 and 20000),
  cta_path text check (cta_path is null or cta_path ~ '^/[A-Za-z0-9/_#?=&.-]*$'),
  unsubscribe_token text,
  dedupe_key text unique,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'logged', 'failed')),
  provider text, provider_id text, error text,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on public.email_outbox (status, created_at);
create index on public.email_outbox (user_id);
alter table public.email_outbox enable row level security;
-- A person can read the emails addressed to them (and an administrator all of
-- them, for support). Nobody writes through the API.
create policy eo_select on public.email_outbox for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Settings default to on when a user has never saved any.
create or replace function epicenter_private.setting_on(p_user uuid, p_setting text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce((select case p_setting
      when 'in_app_reminders' then s.in_app_reminders when 'email_reminders' then s.email_reminders
      when 'email_digest' then s.email_digest when 'email_reports' then s.email_reports end
    from public.notification_settings s where s.user_id = p_user), true);
$$;

-- <user id>.<category>.<hex HMAC-SHA256 of "user:category">, keyed by the secret above.
create or replace function epicenter_private.unsubscribe_token(p_user uuid, p_category text) returns text
  language sql stable security definer set search_path = '' as $$
  select p_user::text || '.' || p_category || '.' ||
    encode(extensions.hmac(convert_to(p_user::text || ':' || p_category, 'UTF8'), c.unsubscribe_key, 'sha256'), 'hex')
  from epicenter_private.automation_config c;
$$;

-- Queues one email if the recipient's settings allow it. Returns whether a row was added.
create or replace function epicenter_private.enqueue_email(p_user uuid, p_category text, p_subject text, p_body text, p_cta text, p_dedupe text)
  returns boolean language plpgsql security definer set search_path = '' as $$
declare addr text; setting text; n integer;
begin
  setting := case p_category when 'reminder' then 'email_reminders' when 'digest' then 'email_digest' when 'report' then 'email_reports' end;
  if setting is not null and not epicenter_private.setting_on(p_user, setting) then return false; end if;
  select u.email into addr from public.users u where u.id = p_user;
  if addr is null then return false; end if;
  insert into public.email_outbox (user_id, to_email, category, subject, body_text, cta_path, unsubscribe_token, dedupe_key)
  values (p_user, addr, p_category, left(p_subject, 200), left(p_body, 20000), p_cta,
    case when setting is null then null else epicenter_private.unsubscribe_token(p_user, p_category) end, p_dedupe)
  on conflict (dedupe_key) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function epicenter_private.cron_ok(p_token text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce(p_token is not null and length(p_token) >= 24 and c.cron_token_hash is not null
    and c.cron_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex'), false)
  from epicenter_private.automation_config c;
$$;

-- Public, no login: the signed link in every non-essential email. The token is
-- checked against the HMAC here, on the server. Returns the category turned
-- off, or null if the token is not valid.
create or replace function public.email_unsubscribe(p_token text) returns text
  language plpgsql security definer set search_path = '' as $$
declare parts text[]; uid uuid; cat text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(reminder|digest|report)\.[0-9a-f]{64}$' then return null; end if;
  parts := string_to_array(p_token, '.'); uid := parts[1]::uuid; cat := parts[2];
  if epicenter_private.unsubscribe_token(uid, cat) is distinct from p_token then return null; end if;
  if not exists (select 1 from public.users u where u.id = uid) then return null; end if;
  insert into public.notification_settings (user_id) values (uid) on conflict (user_id) do nothing;
  update public.notification_settings set
    email_reminders = case when cat = 'reminder' then false else email_reminders end,
    email_digest = case when cat = 'digest' then false else email_digest end,
    email_reports = case when cat = 'report' then false else email_reports end,
    updated_at = now()
  where user_id = uid;
  return cat;
end;
$$;

-- Delivery (packages/notify via the cron route): claim queued rows, then mark each.
-- Callable with the cron token (no login) or by an administrator.
create or replace function public.outbox_claim(p_token text, p_limit integer default 50, p_users uuid[] default null)
  returns table (id uuid, user_id uuid, to_email text, category text, subject text, body_text text, cta_path text, unsubscribe_token text)
  language plpgsql security definer set search_path = '' as $$
begin
  if not (epicenter_private.cron_ok(p_token) or public.is_admin()) then raise exception 'not allowed'; end if;
  return query
    update public.email_outbox o set status = 'sending', attempts = o.attempts + 1
    where o.id in (select q.id from public.email_outbox q
      where (q.status = 'queued' or (q.status = 'sending' and q.created_at < now() - interval '1 hour'))
        and q.attempts < 3 and (p_users is null or q.user_id = any (p_users))
      order by q.created_at limit least(greatest(coalesce(p_limit, 50), 1), 200) for update skip locked)
    returning o.id, o.user_id, o.to_email, o.category, o.subject, o.body_text, o.cta_path, o.unsubscribe_token;
end;
$$;
create or replace function public.outbox_mark(p_token text, p_id uuid, p_ok boolean, p_provider text, p_provider_id text default null, p_error text default null)
  returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (epicenter_private.cron_ok(p_token) or public.is_admin()) then raise exception 'not allowed'; end if;
  update public.email_outbox o set
    status = case when p_ok then case when p_provider = 'dev' then 'logged' else 'sent' end
                  when o.attempts >= 3 then 'failed' else 'queued' end,
    provider = left(p_provider, 40), provider_id = left(p_provider_id, 200), error = left(p_error, 500),
    sent_at = case when p_ok then now() else null end
  where o.id = p_id and o.status = 'sending';
end;
$$;

-- Administrator controls: the cron token (only its hash is kept) and the on switch.
create or replace function public.set_automation_token(p_token text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_token is null or length(p_token) < 24 then raise exception 'token too short'; end if;
  update epicenter_private.automation_config set cron_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex'), updated_at = now();
end;
$$;
create or replace function public.set_automation_enabled(p_on boolean) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update epicenter_private.automation_config set enabled = coalesce(p_on, false), updated_at = now();
end;
$$;

revoke execute on all functions in schema epicenter_private from public, anon, authenticated;
revoke execute on function public.email_unsubscribe(text), public.outbox_claim(text, integer, uuid[]), public.outbox_mark(text, uuid, boolean, text, text, text),
  public.set_automation_token(text), public.set_automation_enabled(boolean) from public;
grant execute on function public.email_unsubscribe(text), public.outbox_claim(text, integer, uuid[]), public.outbox_mark(text, uuid, boolean, text, text, text) to anon, authenticated;
grant execute on function public.set_automation_token(text), public.set_automation_enabled(boolean) to authenticated;
