-- Rack cleaning, and the star lists of a store.
-- 1. docs, rackplan/<store>: who keeps which racks clean: {storeId, p: {person: {r: [racks], w: the same in a few words, t: when}}, at, by}. It stays until the next list.
-- 2. private.rack_days: what became of each rack on each day: {person: {rack: {s: sent, ok or no, at, f: photo, by, byAt, why, n}}}. It is a table of its own, so that a photo does not send the whole day to every open Owner app.
-- 3. shared, racks/<person> and racks/store:<store>: the small copies that phones get at once: their own racks, and the board of the store for its shift incharges, manager and owners.
-- 4. shared, feed/stars:<store>: the star lists. Everyone who works in the store may read them. No pay is in them.
-- Only the service can save any of this, after it has checked who asks. Run after 019, and before the new "join" service is published.
begin;
alter table public.shared drop constraint shared_coll_check;
alter table public.shared add constraint shared_coll_check check (coll in ('feed', 'notices', 'policy', 'replies', 'racks'));
create table private.rack_days (store_id text not null, day date not null, c jsonb not null default '{}', at timestamptz not null default clock_timestamp(), primary key (store_id, day));
create index rack_days_day on private.rack_days (day);
alter table private.rack_days enable row level security;
revoke all on private.rack_days from anon, authenticated, public;

/* ---------- who may read ---------- */
-- The store of someone who works there, and of someone who leads it: a shift incharge or the manager.
create function private.my_place() returns text language sql stable security definer set search_path = '' as $$
  select nullif(store_id, '') from public.members where user_id = (select auth.uid()) and role = 'staff' and not must_change $$;
create function private.my_lead() returns text language sql stable security definer set search_path = '' as $$
  select nullif(m.store_id, '') from public.members m where m.user_id = (select auth.uid()) and m.role = 'staff' and not m.must_change and (m.team = 'si' or private.is_boss(m.staff_id)) $$;
create policy "racks" on public.shared for select to authenticated using (coll = 'racks' and (id = (select private.my_staff()) or id = 'store:' || (select private.my_lead())
  or (left(id, 6) = 'store:' and substr(id, 7) = any ((select private.my_stores())::text[]))));
create policy "star lists of the store" on public.shared for select to authenticated using (coll = 'feed' and id = 'stars:' || (select private.my_place()));
create policy "owner of some stores reads rack plans" on public.docs for select to authenticated using (coll = 'rackplan' and id = any ((select private.my_stores())::text[]));

/* ---------- the small copies ---------- */
-- c: everything of that day. The person gets their own racks of the last three days and how many were clean on the last thirty. The store gets one letter and a time for each rack.
create function private.racks_tell(store text, dd date, person text, c jsonb) returns void language plpgsql volatile security definer set search_path = '' as $$
declare mine jsonb := coalesce(c -> person, '{}'); plan jsonb; r jsonb; k text := dd::text;
begin
  plan := coalesce((select data -> 'p' -> person -> 'r' from public.docs where coll = 'rackplan' and id = store and not gone), '[]');
  insert into public.shared (coll, id, data) values ('racks', person, '{}') on conflict (coll, id) do nothing;
  select case when gone or data ->> 'storeId' is distinct from store then '{}'::jsonb else data end into r from public.shared where coll = 'racks' and id = person for update;
  update public.shared set gone = false, data = jsonb_build_object('storeId', store,
    'd', coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(r -> 'd', '{}')) e where e.key > (dd - 3)::text), '{}') || jsonb_build_object(k, coalesce((select jsonb_object_agg(e.key, (e.value - 'f' - 'who') || case when e.value ? 'f' then '{"f":1}'::jsonb else '{}' end) from jsonb_each(mine) e), '{}')),
    'h', coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(r -> 'h', '{}')) e where e.key > (dd - 30)::text), '{}') || jsonb_build_object(k, jsonb_build_array((select count(*) from jsonb_array_elements_text(plan) x where mine -> x ->> 's' = 'ok'), jsonb_array_length(plan))))
    where coll = 'racks' and id = person;
  insert into public.shared (coll, id, data) values ('racks', 'store:' || store, '{}') on conflict (coll, id) do nothing;
  select case when gone then '{}'::jsonb else data end into r from public.shared where coll = 'racks' and id = 'store:' || store for update;
  update public.shared set gone = false, data = jsonb_build_object('storeId', store,
    'd', coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(r -> 'd', '{}')) e where e.key > (dd - 3)::text), '{}')
      || jsonb_build_object(k, coalesce((select jsonb_object_agg(p.key, (select jsonb_object_agg(e.key, jsonb_build_array(left(e.value ->> 's', 1), coalesce(e.value -> 'byAt', e.value -> 'at'))) from jsonb_each(p.value) e)) from jsonb_each(c) p where p.value <> '{}'), '{}')))
    where coll = 'racks' and id = 'store:' || store;
end $$;

/* ---------- the list of who keeps what clean ---------- */
-- part: {person: [racks] or null}, words: {person: "M2–M10"}. Everyone who is not in it keeps what they have.
create function public.rack_plan_save(u uuid, store text, part jsonb, words jsonb, via text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; o jsonb; p text; v jsonb; n int := 0; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; m public.members; tell text[] := '{}';
begin
  insert into public.docs (coll, id, data) values ('rackplan', store, jsonb_build_object('storeId', store)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store) else data end into d from public.docs where coll = 'rackplan' and id = store for update; o := coalesce(d -> 'p', '{}');
  for p, v in select * from jsonb_each(part) loop
    if jsonb_typeof(v) = 'array' and jsonb_array_length(v) > 0 then if o -> p -> 'r' is distinct from v then o := o || jsonb_build_object(p, jsonb_build_object('r', v, 'w', left(coalesce(words ->> p, ''), 120), 't', ts)); n := n + 1; tell := tell || p; end if;
    elsif o ? p then o := o - p; n := n + 1; end if;
  end loop;
  if n = 0 then return '{"ok":true,"n":0}'; end if;
  select * into m from public.members where user_id = u;
  update public.docs set gone = false, data = d || jsonb_build_object('p', o, 'at', ts, 'by', jsonb_build_object('id', m.staff_id, 'name', case when m.role = 'owner' then 'Owner' else (select data ->> 'name' from public.docs where coll = 'staff' and id = m.staff_id) end)) where coll = 'rackplan' and id = store;
  perform private.note('rack', 'plan', 'done', null, store, 'rackplan/' || store, jsonb_build_object('n', n), jsonb_build_object('uid', u), via);
  begin foreach p in array tell loop perform private.alert(private.login_of(p), 'staff', 'job', 'rknew', jsonb_build_object('r', o -> p ->> 'w', 'n', jsonb_array_length(o -> p -> 'r')), '{"v":"clean"}', null, false, u); end loop; exception when others then raise warning 'alerts: %', sqlerrm; end;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

/* ---------- one day ---------- */
create function public.rack_day(store text, dd date) returns jsonb language sql stable security definer set search_path = '' as $$ select coalesce((select c from private.rack_days where store_id = store and day = dd), '{}') $$;
-- What happened to some racks of one person. val: {s: sent, f: photo} from the person, {s: ok or no, by, who, why} from who checks it, {s: back} to take a check back.
-- Gives the paths of photos that a newer one replaced, so the service can delete them.
create function public.rack_save(u uuid, store text, dd date, person text, racks text[], val jsonb, via text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare cs jsonb; mine jsonb; e jsonb; x text; act text := val ->> 's'; plan jsonb; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; was_in int; now_in int; n int := 0; al int; okd int; old jsonb := '[]'; k text := 'rack/' || store || '_' || dd || '/' || person; li bigint; done text[] := '{}';
begin
  if act not in ('sent', 'ok', 'no', 'back') or not exists (select 1 from public.docs where coll = 'staff' and id = person and not gone and data ->> 'storeId' = store) then return '{"error":"shift"}'; end if;
  plan := coalesce((select data -> 'p' -> person -> 'r' from public.docs where coll = 'rackplan' and id = store and not gone), '[]');
  insert into private.rack_days (store_id, day) values (store, dd) on conflict do nothing;
  select q.c into cs from private.rack_days q where q.store_id = store and q.day = dd for update; mine := coalesce(cs -> person, '{}');
  select count(*) into was_in from jsonb_array_elements_text(plan) r where mine -> r ->> 's' in ('sent', 'ok');
  foreach x in array racks loop
    e := mine -> x; if not (plan ? x) and e is null then continue; end if;
    if act = 'sent' then
      if e ->> 's' = 'ok' then return '{"error":"done"}'; end if; if coalesce((e ->> 'n')::int, 0) >= 12 then return '{"error":"many"}'; end if;
      if e -> 'f' ->> 'p' is not null and e -> 'f' ->> 'p' <> val -> 'f' ->> 'p' then old := old || jsonb_build_array(e -> 'f' -> 'p'); end if;
      mine := mine || jsonb_build_object(x, jsonb_build_object('s', 'sent', 'at', ts, 'f', val -> 'f', 'n', coalesce((e ->> 'n')::int, 0) + 1));
    elsif act = 'back' then
      if e is null then continue; elsif e ? 'f' then mine := mine || jsonb_build_object(x, (e - 'by' - 'who' - 'byAt' - 'why') || '{"s":"sent"}'); else mine := mine - x; end if;
    else
      if e ->> 's' = act and coalesce(e ->> 'why', '') = coalesce(val ->> 'why', '') then continue; end if;
      mine := mine || jsonb_build_object(x, jsonb_strip_nulls((coalesce(e, '{}') - 'why') || jsonb_build_object('s', act, 'by', val ->> 'by', 'who', val ->> 'who', 'byAt', ts, 'why', case when act = 'no' then nullif(left(val ->> 'why', 120), '') end)));
    end if;
    n := n + 1; done := done || x;
  end loop;
  al := jsonb_array_length(plan); select count(*) filter (where mine -> r ->> 's' in ('sent', 'ok')), count(*) filter (where mine -> r ->> 's' = 'ok') into now_in, okd from jsonb_array_elements_text(plan) r;
  if n = 0 then return jsonb_build_object('ok', true, 'n', 0, 'c', mine, 'old', old); end if;
  cs := cs || jsonb_build_object(person, mine); update private.rack_days q set c = cs, at = clock_timestamp() where q.store_id = store and q.day = dd; perform private.racks_tell(store, dd, person, cs);
  -- The activity log: when everything is sent, and what was checked. Checks made one after another are one line.
  if act = 'sent' then
    if al > 0 and now_in = al and was_in < al then update public.logs set status = 'done' where ref = k and status = 'waiting'; perform private.note('rack', 'sent', 'waiting', person, store, k, jsonb_build_object('date', dd, 'n', al), jsonb_build_object('id', person), 'staff'); end if;
  elsif act <> 'back' then
    if al > 0 and not exists (select 1 from jsonb_each(mine) q where q.value ->> 's' = 'sent') then update public.logs set status = 'checked' where ref = k and status = 'waiting'; end if;
    select max(id) into li from public.logs where ref = k and kind = 'rack' and logs.act = val ->> 's' and who = coalesce(nullif(val ->> 'who', ''), 'owner:' || u) and at > now() - interval '30 minutes';
    if li is not null then update public.logs set d = d || jsonb_build_object('n', coalesce((d ->> 'n')::int, 0) + n, 'r', left(concat_ws(', ', d ->> 'r', array_to_string(done, ', ')), 200)) where id = li;
    else perform private.note('rack', act, case act when 'ok' then 'checked' else 'done' end, person, store, k, jsonb_build_object('date', dd, 'n', n, 'r', left(array_to_string(done, ', '), 200), 'why', case when act = 'no' then val ->> 'why' end), jsonb_build_object('uid', u), via); end if;
  end if;
  begin
    if act = 'no' then perform private.alert(private.login_of(person), 'staff', 'job', 'rkno', jsonb_build_object('r', left(array_to_string(done, ', '), 80), 'w', val ->> 'why'), '{"v":"clean"}', null, true, u);
    elsif act = 'ok' and al > 0 and okd = al then perform private.alert(private.login_of(person), 'staff', 'job', 'rkok', jsonb_build_object('n', al), '{"v":"clean"}', 'rkok/' || dd, false, u); end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return jsonb_build_object('ok', true, 'n', n, 'c', mine, 'old', old);
end $$;
-- The photos of older days were deleted by the service, so nothing points to them any more. After two months the day goes too.
create function public.rack_old(before date) returns void language sql volatile security definer set search_path = '' as $$
  delete from private.rack_days where day < (now() at time zone 'Asia/Kolkata')::date - 62;
  update private.rack_days q set c = coalesce((select jsonb_object_agg(p.key, (select jsonb_object_agg(e.key, e.value - 'f') from jsonb_each(p.value) e)) from jsonb_each(q.c) p where p.value <> '{}'), '{}')
    where q.day < before and exists (select 1 from jsonb_each(q.c) p, jsonb_each(p.value) e where e.value ? 'f') $$;
-- A person who was added by mistake and deleted takes their racks along.
create function private.racks_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.shared set data = '{}', gone = true where coll = 'racks' and id = new.id and not gone;
  update public.docs set data = data || jsonb_build_object('p', (data -> 'p') - new.id) where coll = 'rackplan' and not gone and data -> 'p' ? new.id;
  return null;
end $$;
create trigger racks_gone after update on public.docs for each row when (new.coll = 'staff' and new.gone and not old.gone) execute function private.racks_gone();

/* ---------- reminders ---------- */
-- At the start of the shift, and an hour and a half before its end when something is left. The shift incharge hears of photos that wait, and shortly before the end of what is not clean yet.
create function private.remind_racks(n timestamp default (now() at time zone 'Asia/Kolkata')) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s record; h record; p record; c jsonb; al int; open int; wait int; lf int; wt int; lead uuid[];
begin
  for s in select d.id, d.data d, r.data -> 'p' p from public.docs d join public.docs r on r.coll = 'rackplan' and r.id = d.id and not r.gone where d.coll = 'stores' and not d.gone and coalesce(d.data ->> 'active', 'true') <> 'false' and coalesce(r.data -> 'p', '{}') <> '{}' loop
    begin
      for h in select x.*, dd::date dd from generate_series(n::date - 1, n::date, interval '1 day') dd, private.shifts_on(s.d, dd::date) x where x.a <= n and x.z + interval '30 minutes' > n loop
        c := coalesce((select q.c from private.rack_days q where q.store_id = s.id and q.day = h.dd), '{}'); lf := 0; wt := 0;
        for p in select e.key id, e.value -> 'r' r, e.value ->> 'w' w from jsonb_each(s.p) e where jsonb_array_length(coalesce(e.value -> 'r', '[]')) > 0 and private.shift_of(e.key, h.dd) = h.name loop
          select count(*), count(*) filter (where coalesce(c -> p.id -> r ->> 's', 'no') = 'no'), count(*) filter (where c -> p.id -> r ->> 's' = 'sent' and (c -> p.id -> r ->> 'at')::numeric < extract(epoch from (n at time zone 'Asia/Kolkata')) * 1000 - 600000) into al, open, wait from jsonb_array_elements_text(p.r) r;
          lf := lf + open; wt := wt + wait;
          if n < h.a + interval '30 minutes' and open = al then perform private.alert(private.login_of(p.id), 'staff', 'job', 'rkstart', jsonb_build_object('n', al, 'r', p.w), '{"v":"clean"}', 'rkstart/' || h.dd); end if;
          if open > 0 and n >= h.z - interval '90 minutes' and n < h.z - interval '20 minutes' then perform private.alert(private.login_of(p.id), 'staff', 'job', 'rkend', jsonb_build_object('n', open, 'at', to_char(h.z, 'HH24:MI')), '{"v":"clean"}', 'rkend/' || h.dd); end if;
        end loop;
        if wt = 0 and (lf = 0 or n < h.z - interval '45 minutes') then continue; end if;
        select array_agg(q.user_id) into lead from public.members q where q.role = 'staff' and not q.must_change and q.store_id = s.id and q.team = 'si' and private.shift_of(q.staff_id, h.dd) = h.name;
        if lead is null then select array_agg(q.user_id) into lead from public.members q where q.role = 'staff' and not q.must_change and q.store_id = s.id and q.team = 'si'; end if;
        if wt > 0 then perform private.alert(lead, 'staff', 'job', 'rkwait', jsonb_build_object('n', wt, 's', h.name), '{"v":"clean"}', 'rkwait/' || h.dd || '/' || h.name || '/' || floor(extract(epoch from n - h.a) / 7200)); end if;
        if lf > 0 and n >= h.z - interval '45 minutes' and n < h.z then perform private.alert(lead, 'staff', 'job', 'rkleft', jsonb_build_object('n', lf, 's', h.name), '{"v":"clean"}', 'rkleft/' || h.dd || '/' || h.name); end if;
      end loop;
    exception when others then raise warning 'rack reminders of %: %', s.id, sqlerrm; end;
  end loop;
end $$;
do $$ begin if to_regnamespace('cron') is not null then perform cron.schedule('racks', '3-59/10 * * * *', 'select private.remind_racks()'); end if; end $$;

-- How much space all photos use, with these.
create or replace function private.proof_total() returns table (files bigint, bytes bigint) language sql stable security definer set search_path = '' as $$
  select count(*), coalesce(sum((x ->> 's')::bigint), 0) from (
    select x from public.docs, jsonb_each(data -> 'proof') e, jsonb_array_elements(e.value) x where coll = 'days' and jsonb_typeof(data -> 'proof') = 'object'
    union all select x from public.docs, jsonb_each(data -> 'own') e, jsonb_array_elements(e.value -> 'f') x where coll = 'days' and jsonb_typeof(data -> 'own') = 'object' and jsonb_typeof(e.value -> 'f') = 'array'
    union all select e.value -> 'f' from private.rack_days q, jsonb_each(q.c) p, jsonb_each(p.value) e where e.value ? 'f') q where private.is_owner() $$;

revoke execute on function private.my_place(), private.my_lead(), private.racks_tell(text, date, text, jsonb), private.racks_gone(), private.remind_racks(timestamp), public.rack_plan_save(uuid, text, jsonb, jsonb, text), public.rack_day(text, date), public.rack_save(uuid, text, date, text, text[], jsonb, text), public.rack_old(date) from public, anon, authenticated;
grant execute on function private.my_place(), private.my_lead() to authenticated;
grant execute on function public.rack_plan_save(uuid, text, jsonb, jsonb, text), public.rack_day(text, date), public.rack_save(uuid, text, date, text, text[], jsonb, text), public.rack_old(date) to service_role;
commit;
