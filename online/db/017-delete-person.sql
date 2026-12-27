-- 017: the owner can delete someone who was added by mistake or twice.
-- Run after 016 and before the site is published. Nothing is deleted by running it, and no data changes.
begin;

-- Something is really written there. A mark that was cleared again leaves an empty record behind.
create function private.written(v jsonb) returns boolean language sql immutable set search_path = '' as $$ select coalesce(jsonb_strip_nulls(v), 'null') not in ('null', '{}') $$;

-- Takes one person out of a list {person: value}. With `q` the value goes to that person, unless something is written for them already.
create function private.swap_one(o jsonb, p text, q text) returns jsonb language sql immutable set search_path = '' as $$
  select case when o is null or not o ? p then o when q is not null and private.written(o -> p) and not private.written(o -> q) then (o - p) || jsonb_build_object(q, o -> p) else o - p end $$;
-- The same for all lists of one day: attendance, housekeeping and security, own Zepto screens, and the people of every shift.
create function private.swap_day(d jsonb, p text, q text) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  foreach k in array array['att', 'support', 'own'] loop if d -> k ? p then d := jsonb_set(d, array[k], private.swap_one(d -> k, p, q)); end if; end loop;
  for k in select jsonb_object_keys(coalesce(d -> 'shifts', '{}')) loop if d -> 'shifts' -> k -> 'people' ? p then d := jsonb_set(d, array['shifts', k, 'people'], private.swap_one(d -> 'shifts' -> k -> 'people', p, q)); end if; end loop;
  return d;
end $$;

-- What is recorded for one person, over all months. The app counts the same for its examples: tracesOf in core.js.
create function private.staff_traces(p text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'days', (select count(distinct x.d) from (
        select a.data ->> 'date' as d from public.docs a where a.coll = 'days' and not a.gone and (private.written(a.data -> 'att' -> p) or private.written(a.data -> 'support' -> p) or private.written(a.data -> 'own' -> p)
          or exists (select 1 from jsonb_each(coalesce(a.data -> 'shifts', '{}')) s where private.written(s.value -> 'people' -> p)))
        union all select k from public.docs r, jsonb_object_keys(coalesce(r.data -> 'm' -> p, '{}')) k where r.coll = 'rosters' and not r.gone and private.written(r.data -> 'm' -> p)) x),
    'ros', (select count(*) from public.docs r where r.coll = 'rosters' and not r.gone and (private.written(r.data -> 'p' -> p) or private.written(r.data -> 'm' -> p))),
    'shut', (select coalesce(jsonb_agg(right(c.id, 7) order by right(c.id, 7)), '[]') from public.docs c where c.coll = 'closed' and not c.gone and exists (select 1 from jsonb_array_elements(coalesce(c.data -> 'rows', '[]')) r where r ->> 'id' = p and coalesce((r ->> 'net')::numeric, 0) <> 0)),
    'given', (select coalesce(sum(jsonb_array_length(w.data -> 'p' -> p)), 0) from public.docs w where w.coll = 'wages' and not w.gone and jsonb_typeof(w.data -> 'p' -> p) = 'array'),
    'prize', (select count(*) from public.docs w where w.coll = 'wins' and not w.gone and private.written(w.data -> 'paid' -> p)),
    'final', (select jsonb_build_object('net', coalesce(f.data -> 'net', '0'), 'paid', f.data ->> 'paid' is not null) from public.docs f where f.coll = 'final' and f.id = p and not f.gone),
    'adv', (select jsonb_build_object('n', count(*), 'sum', coalesce(sum((a.data ->> 'amount')::numeric), 0)) from public.docs a where a.coll = 'advances' and not a.gone and a.data ->> 'staffId' = p),
    'warn', (select count(*) from public.docs w where w.coll = 'warnings' and not w.gone and w.data ->> 'staffId' = p),
    'letter', exists (select 1 from public.docs l where l.coll = 'letters' and l.id = p and not l.gone and l.data ->> 'sentAt' is not null),
    'papers', coalesce((select jsonb_array_length(coalesce(l.data -> 'list', '[]')) from public.docs l where l.coll = 'papers' and l.id = p and not l.gone), 0),
    'tk', (select count(*) from public.help h where h.coll = 'tickets' and h.staff_id = p and not h.gone),
    'login', exists (select 1 from public.members m where m.staff_id = p)) $$;

/* Deletes one person, all or nothing. Only an owner with full control. With really = false it only says what is recorded.
   Money that went to someone stays in the books: with a closed salary, a payment, a paid prize, or a paid final pay after days of work, the answer is {"error": "kept"}.
   With `into_id` the attendance, report numbers, rosters, advances, warnings and tickets go to that person of the same store first. What that person has for a day stays.
   What they answered themselves, such as agreeing to the rules, is never changed by anyone (see stamp), so it stays in `shared`. No screen shows it without the person.
   The login ends with the staff record, see follow_staff. One line in the activity log says who was deleted, and nobody gets an alert. */
create function private.staff_drop(person text, into_id text, really boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s jsonb; t jsonb; f jsonb; q text := nullif(into_id, ''); r record; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if not private.is_full() then raise exception 'Not allowed' using errcode = '42501'; end if;
  select data into s from public.docs where coll = 'staff' and id = person and not gone for update; if s is null then return '{"error":"gone"}'; end if;
  f := private.staff_traces(person); if really is not true then return f || '{"ok":true}'; end if;
  if jsonb_array_length(f -> 'shut') > 0 or (f ->> 'given')::int > 0 or (f ->> 'prize')::int > 0 or ((f -> 'final' ->> 'paid')::boolean and (f ->> 'days')::int > 0) then return f || '{"error":"kept"}'; end if;
  if q is not null then
    select data into t from public.docs where coll = 'staff' and id = q and id <> person and not gone and data ->> 'storeId' = s ->> 'storeId' and (coalesce(data ->> 'team', '') in ('house', 'guard')) = (coalesce(s ->> 'team', '') in ('house', 'guard')) for update;
    if t is null then return '{"error":"into"}'; end if;
  end if;
  perform private.note('staff', 'removed', 'removed', person, s ->> 'storeId', 'staff/' || person, jsonb_build_object('days', nullif((f ->> 'days')::int, 0), 'to', t ->> 'name', 'final', case when (f -> 'final' ->> 'paid')::boolean then f -> 'final' -> 'net' end));
  perform set_config('app.quiet', '1', true);
  for r in select id, data from public.docs where coll = 'days' and not gone and (data -> 'att' ? person or data -> 'support' ? person or data -> 'own' ? person or exists (select 1 from jsonb_each(coalesce(data -> 'shifts', '{}')) x where x.value -> 'people' ? person)) order by id for update loop
    update public.docs set data = private.swap_day(r.data, person, q) where coll = 'days' and id = r.id;
  end loop;
  update public.docs set data = data || jsonb_strip_nulls(jsonb_build_object('p', private.swap_one(data -> 'p', person, q), 't', private.swap_one(data -> 't', person, q), 'm', private.swap_one(data -> 'm', person, q)))
    where coll = 'rosters' and not gone and (data -> 'p' ? person or data -> 't' ? person or data -> 'm' ? person);
  if q is not null then
    update public.docs set data = data || jsonb_build_object('staffId', q) where coll in ('advances', 'warnings') and not gone and data ->> 'staffId' = person;
    update public.help set data = data || jsonb_build_object('staffId', q), at = clock_timestamp() where staff_id = person and not gone;
  end if;
  update public.docs set data = '{}', gone = true where not gone and ((coll in ('pay', 'ids', 'managers', 'letters', 'papers', 'final') and id = person) or (coll in ('advances', 'warnings') and data ->> 'staffId' = person));
  update public.shared set data = '{}', gone = true where not gone and ((coll = 'feed' and id = person) or (coll = 'notices' and data -> 'to' ->> 'staffId' = person));
  update public.help set data = jsonb_strip_nulls(jsonb_build_object('t', data -> 't', 'staffId', data -> 'staffId', 'storeId', data -> 'storeId', 'kind', data -> 'kind', 'priv', data -> 'priv')), gone = true, at = clock_timestamp() where staff_id = person and not gone;
  -- Nothing waits for an answer about someone who is not there any more.
  update public.logs set status = 'done' where about = person and status = 'waiting';
  update public.docs set data = '{}', gone = true where coll = 'staff' and id = person;
  perform set_config('app.quiet', '', true);
  return f || '{"ok":true,"gone":true}';
end $$;
create function public.staff_drop(person text, into_id text, really boolean) returns jsonb language sql volatile security invoker set search_path = '' as $$ select private.staff_drop(person, into_id, really) $$;

revoke execute on function private.written(jsonb), private.swap_one(jsonb, text, text), private.swap_day(jsonb, text, text), private.staff_traces(text), private.staff_drop(text, text, boolean), public.staff_drop(text, text, boolean) from public, anon, authenticated;
grant execute on function private.staff_drop(text, text, boolean), public.staff_drop(text, text, boolean) to authenticated;
commit;
