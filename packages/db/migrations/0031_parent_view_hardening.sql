-- Two leaks closed before release: a document row could point at another
-- student's file, and plan reasons could mention the Compass.

create or replace function public.family_can_read_document(path text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documents d where d.storage_path = path and split_part(path, '/', 1) = d.owner_id::text
    and d.family_shared and public.parent_can_view(d.owner_id));
$$;
create or replace function public.family_reasons(reasons jsonb) returns jsonb
  language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(coalesce(reasons, '[]')) x where x #>> '{}' not ilike '%compass%';
$$;
revoke execute on function public.family_reasons(jsonb) from public, anon, authenticated;
do $$
declare src text := pg_get_functiondef('public.family_view(uuid)'::regprocedure);
begin
  src := replace(src, '''reasons'', i -> ''reasons''', '''reasons'', public.family_reasons(i -> ''reasons'')');
  src := replace(src, 'where d.owner_id = target and d.family_shared', 'where d.owner_id = target and d.family_shared and split_part(d.storage_path, ''/'', 1) = target::text');
  execute src;
end $$;
