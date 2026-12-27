-- A person's own screenshot of Zepto's app, sent after the shift: the four numbers and the photo.
-- They are kept with the day: {"own": {"staff id": {v: {orders, ipp, defects, defPct}, rt, shift, hand, at, n, f: [photos], was: [what was sent before]}}}.
-- Only the service can save them, after it has checked who sent them. Nobody can write them from an app.
begin;

-- One person's numbers of one day. The row is locked, so a report that is saved at the same moment is not lost.
create function public.own_save(store text, day text, person text, val jsonb, item jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || day; d jsonb; o jsonb; x jsonb; n int;
begin
  if not exists (select 1 from public.docs where coll = 'staff' and id = person and not gone and data ->> 'storeId' = store) then return '{"error":"shift"}'; end if;
  insert into public.docs (coll, id, data) values ('days', k, jsonb_build_object('storeId', store, 'date', day)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'date', day) else data end into d from public.docs where coll = 'days' and id = k for update;
  o := d -> 'own' -> person;
  -- The same photo with the same numbers once more: the phone did not get the first answer.
  if o -> 'v' = val -> 'v' and o -> 'f' -> 0 ->> 'p' = item ->> 'p' then return jsonb_build_object('ok', true, 'n', o -> 'n'); end if;
  n := coalesce((o ->> 'n')::int, 0) + 1; if n > 20 then return '{"error":"many"}'; end if;
  x := val || jsonb_build_object('n', n, 'at', item -> 'at',
    'f', jsonb_build_array(item) || coalesce((select jsonb_agg(e order by i) from (select e, i from jsonb_array_elements(coalesce(o -> 'f', '[]')) with ordinality t (e, i) where e ->> 'p' <> item ->> 'p' order by i limit 3) q), '[]'),
    'was', case when o is null then '[]' else (select jsonb_agg(e order by i) from jsonb_array_elements(jsonb_build_array(jsonb_build_object('v', o -> 'v', 'rt', o -> 'rt', 'at', o -> 'at')) || coalesce(o -> 'was', '[]')) with ordinality t (e, i) where i <= 5) end);
  update public.docs set data = d || jsonb_build_object('own', coalesce(d -> 'own', '{}') || jsonb_build_object(person, x)), gone = false where coll = 'days' and id = k;
  perform private.note('shot', case when n = 1 then 'sent' else 'again' end, 'done', person, store, 'days/' || k || '/own/' || person,
    jsonb_build_object('date', day, 'shift', nullif(val ->> 'shift', ''), 'orders', val -> 'v' -> 'orders', 'ipp', val -> 'v' -> 'ipp', 'n', n), jsonb_build_object('id', person), 'staff');
  return jsonb_build_object('ok', true, 'n', n);
end $$;

-- When the owner frees space, the photos of a day go and the numbers stay.
create function public.own_clear(store text, day text) returns jsonb language sql volatile security definer set search_path = '' as $$
  update public.docs set data = data || jsonb_build_object('own', (select jsonb_object_agg(e.key, e.value - 'f') from jsonb_each(data -> 'own') e))
    where coll = 'days' and id = store || '_' || day and jsonb_typeof(data -> 'own') = 'object' and data -> 'own' <> '{}' returning '{"ok":true}'::jsonb $$;

-- How much space all photos use, with these.
create or replace function private.proof_total() returns table (files bigint, bytes bigint) language sql stable security definer set search_path = '' as $$
  select count(*), coalesce(sum((x ->> 's')::bigint), 0) from (
    select x from public.docs, jsonb_each(data -> 'proof') e, jsonb_array_elements(e.value) x where coll = 'days' and jsonb_typeof(data -> 'proof') = 'object'
    union all select x from public.docs, jsonb_each(data -> 'own') e, jsonb_array_elements(e.value -> 'f') x where coll = 'days' and jsonb_typeof(data -> 'own') = 'object' and jsonb_typeof(e.value -> 'f') = 'array') q where private.is_owner() $$;

revoke execute on function public.own_save(text, text, text, jsonb, jsonb), public.own_clear(text, text) from public, anon, authenticated;
grant execute on function public.own_save(text, text, text, jsonb, jsonb), public.own_clear(text, text) to service_role;
commit;
