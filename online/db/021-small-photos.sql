-- Photos that are already stored are made smaller, from the owner's phone or computer: see shrink in proof.js. A new photo is made small before it is sent.
-- The file stays at its place, so everything that points to it goes on working. Only its size and kind are written again here.
-- Run after 020. Nothing changes by itself.
begin;
-- The photos that are larger than `above` bytes, in the order of their names: how many, how much, and the next few after a name.
create function public.photos_big(above bigint, after text, n int) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if to_regclass('storage.objects') is null then return '{"n":0,"bytes":0,"all":0,"list":[]}'; end if;
  execute $q$ with p as (select name, (metadata ->> 'size')::bigint s, metadata ->> 'mimetype' t from storage.objects where bucket_id = 'proof' and metadata ->> 'mimetype' like 'image/%' and metadata ->> 'size' ~ '^\d+$'), b as (select * from p where s > $1)
    select jsonb_build_object('n', (select count(*) from b), 'bytes', (select coalesce(sum(s), 0) from b), 'all', (select coalesce(sum(s), 0) from p),
      'list', coalesce((select jsonb_agg(jsonb_build_object('p', name, 's', s, 't', t) order by name) from (select * from b where name collate "C" > $2 order by name collate "C" limit $3) x), '[]')) $q$ into r using above, after, n; return r;
end $$;
-- One value in which every {p: path} gets its new size and kind.
create function private.size_in(j jsonb, path text, bytes bigint, mime text) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if position(path in j::text) = 0 then return j; end if;
  if jsonb_typeof(j) = 'array' then return (select jsonb_agg(private.size_in(e, path, bytes, mime) order by i) from jsonb_array_elements(j) with ordinality t (e, i)); end if;
  if jsonb_typeof(j) = 'object' then if j ->> 'p' = path then return j || jsonb_build_object('s', bytes, 't', mime); end if; return (select jsonb_object_agg(k, private.size_in(v, path, bytes, mime)) from jsonb_each(j) e (k, v)); end if; return j;
end $$;
create function public.photo_size(path text, bytes bigint, mime text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare a text[] := string_to_array(path, '/'); n int := 0; k int;
begin
  perform set_config('app.quiet', '1', true);
  if a[1] = 'help' then update public.help set data = private.size_in(data, path, bytes, mime) where not gone and coll = 'chats' and data ->> 't' = a[2] and position(path in data::text) > 0; get diagnostics n = row_count;
  elsif a[1] = 'papers' then update public.docs set data = private.size_in(data, path, bytes, mime) where coll = 'papers' and id = a[2] and not gone and position(path in data::text) > 0; get diagnostics n = row_count;
  elsif a[1] not in ('roster', 'rack') then update public.docs set data = private.size_in(data, path, bytes, mime) where coll = 'days' and id = case when a[1] = 'self' then a[2] || '_' || a[3] else a[1] || '_' || a[2] end and not gone and position(path in data::text) > 0; get diagnostics n = row_count; end if;
  perform set_config('app.quiet', '', true); return jsonb_build_object('ok', true, 'n', n);
end $$;
revoke execute on function public.photos_big(bigint, text, int), private.size_in(jsonb, text, bigint, text), public.photo_size(text, bigint, text) from public, anon, authenticated;
grant execute on function public.photos_big(bigint, text, int), public.photo_size(text, bigint, text) to service_role;
commit;
