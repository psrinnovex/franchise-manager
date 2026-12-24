-- 1. A store manager login: one store only, and never salaries, profit, costs or letters.
-- 2. PAN, last 4 digits of Aadhaar and bank details: the owners, that store's manager, and the person themself.
-- 3. Shift reports sent by the shift incharge, saved by the service after its checks.
-- 4. Proof photos and files. The list is in docs 'proofs'; the files are in a closed store that only the service can open.
begin;

-- The owner names a manager by adding docs 'managers/<staff id>'. Only owners can write that list.
create function private.my_store() returns text language sql stable security definer set search_path = '' as $$
  select nullif(m.store_id, '') from public.members m join public.docs d on d.coll = 'managers' and d.id = m.staff_id and not d.gone
  where m.user_id = (select auth.uid()) and m.role = 'staff' and not m.must_change $$;
create function private.is_boss(person text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.docs where coll = 'managers' and id = person and not gone) $$;
-- Someone who works in this manager's store.
create function private.here(person text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.docs where coll = 'staff' and id = person and not gone and data ->> 'storeId' = private.my_store()) $$;
-- What a manager may write: their own store's staff, details and daily records. Not another manager's record.
create function private.store_part(c text, i text, d jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select case c
    when 'staff' then d ->> 'storeId' = s and (i = private.my_staff() or not private.is_boss(i))
    when 'days' then d ->> 'storeId' = s and i = s || '_' || (d ->> 'date')
    when 'ids' then private.here(i) and (i = private.my_staff() or not private.is_boss(i))
    else false end from (select private.my_store() s) x where s is not null $$;

drop policy "owners read" on public.docs;
drop policy "owners add" on public.docs;
drop policy "owners change" on public.docs;
create policy "read" on public.docs for select to authenticated using (
  (select private.is_owner())
  or (coll in ('ids', 'managers') and id = (select private.my_staff()))
  or (coll = 'stores' and id = (select private.my_store()))
  or (coll in ('staff', 'days', 'proofs') and data ->> 'storeId' = (select private.my_store()))
  or (coll = 'settings' and id = 'app' and (select private.my_store()) is not null)
  or (coll in ('ids', 'managers') and (select private.my_store()) is not null and private.here(id)));
create policy "add" on public.docs for insert to authenticated with check ((select private.is_owner()) or (not gone and private.store_part(coll, id, data)));
create policy "change" on public.docs for update to authenticated
  using ((select private.is_owner()) or (not gone and private.store_part(coll, id, data)))
  with check ((select private.is_owner()) or (not gone and private.store_part(coll, id, data)));

-- A manager also sees approved leave in their store, so shift reports start with the right marks.
drop policy "owners read all, staff read their own" on public.shared;
create policy "owners read all, staff read their own" on public.shared for select to authenticated using (
  (select private.is_owner())
  or (coll in ('feed', 'replies') and staff_id = (select private.my_staff()))
  or (coll = 'policy' and (select private.my_staff()) is not null)
  or (coll = 'notices' and private.for_me(data -> 'to'))
  or (coll = 'replies' and data ->> 'kind' = 'request' and data -> 'data' ->> 'type' = 'leave' and data ->> 'status' = 'yes'
      and (select private.my_store()) is not null and private.here(staff_id)));

-- PAN and bank details are checked here too, so a full Aadhaar number can never be saved. The server notes who changed them.
-- When a manager or anyone but an owner changes the bank account, it waits for an owner to check it.
create function private.check_ids() returns trigger language plpgsql security definer set search_path = '' as $$
declare d jsonb := new.data; o jsonb := '{}'; who public.members; k text; b text[] := array['holder', 'acct', 'ifsc', 'upi'];
begin
  if new.gone then new.data := '{}'; return new; end if;
  for k in select jsonb_object_keys(d) loop
    if k not in ('pan', 'aadhaar', 'holder', 'acct', 'ifsc', 'bank', 'upi', 'uan', 'esi', 'at', 'by', 'byName', 'checked') or length(d ->> k) > 120 then raise exception 'Check the details' using errcode = '22023'; end if;
  end loop;
  if coalesce(d ->> 'pan', '') !~ '^([A-Z]{5}[0-9]{4}[A-Z])?$' or coalesce(d ->> 'aadhaar', '') !~ '^([0-9]{4})?$' or coalesce(d ->> 'acct', '') !~ '^([0-9]{6,18})?$'
    or coalesce(d ->> 'ifsc', '') !~ '^([A-Z]{4}0[A-Z0-9]{6})?$' or coalesce(d ->> 'uan', '') !~ '^([0-9]{12})?$' or coalesce(d ->> 'esi', '') !~ '^([0-9]{10}|[0-9]{17})?$' then
    raise exception 'Check the details' using errcode = '22023'; end if;
  if tg_op = 'UPDATE' and not old.gone then o := old.data; end if;
  select * into who from public.members where user_id = auth.uid();
  d := d - array['at', 'by', 'byName', 'checked'];
  new.data := d || jsonb_build_object('at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint, 'by', coalesce(who.staff_id, who.role, 'owner'),
    'byName', case when who.role = 'staff' then (select data ->> 'name' from public.docs where coll = 'staff' and id = who.staff_id) else 'The owner' end,
    'checked', case when who.role = 'staff' then (select bool_and(coalesce(o ->> x, '') = coalesce(d ->> x, '')) from unnest(b) x) and coalesce((o ->> 'checked')::boolean, coalesce(d ->> 'acct', '') = '') else true end);
  return new;
end $$;
create trigger check_ids before insert or update on public.docs for each row when (new.coll = 'ids') execute function private.check_ids();

-- A manager who leaves stops being a manager.
create or replace function private.follow_staff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.gone or new.data ->> 'active' = 'false' then
    delete from public.members where staff_id = new.id;
    update public.docs set data = '{}', gone = true where coll = 'managers' and id = new.id and not gone;
  else update public.members set store_id = new.data ->> 'storeId', team = new.data ->> 'team', shift = new.data ->> 'shift' where staff_id = new.id; end if;
  return new;
end $$;

-- Logins: a manager can make and stop them for their own store, but never for a manager.
create or replace function private.end_login(person text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not (private.is_owner() or (private.here(person) and not private.is_boss(person))) then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.members where staff_id = person;
end $$;
create or replace function private.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, made_at timestamptz) language sql stable security definer set search_path = '' as $$
  select m.staff_id, m.login_id, m.joined_at, case when m.must_change then m.temp_until end, m.made_at from public.members m where m.role = 'staff' and (private.is_owner() or private.here(m.staff_id)) $$;
create or replace function public.staff_start(maker uuid, person text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; w public.members; p jsonb;
begin
  select * into w from public.members where user_id = maker and not must_change;
  if w.user_id is null then return '{"error":"owner"}'; end if;
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false';
  if w.role <> 'owner' and not (private.is_boss(w.staff_id) and coalesce(p ->> 'storeId', '') = w.store_id and w.store_id <> '' and not private.is_boss(person)) then return '{"error":"owner"}'; end if;
  if p is null then return '{"error":"person"}'; end if;
  select * into m from public.members where staff_id = person;
  return jsonb_build_object('user_id', m.user_id, 'login_id', m.login_id);
end $$;

-- Used only by the service. Saves one shift from its incharge, unless an owner or manager has already saved or checked it.
create function public.report_save(store text, day text, sh text, part jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || day; cur jsonb; d jsonb;
begin
  insert into public.docs (coll, id, data) values ('days', k, jsonb_build_object('storeId', store, 'date', day)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'date', day) else data end into d from public.docs where coll = 'days' and id = k for update;
  cur := d -> 'shifts' -> sh;
  if coalesce((cur ->> 'done')::numeric, 0) > 0 and (cur -> 'by' ->> 'k' is distinct from 's' or coalesce((cur ->> 'ok')::numeric, 0) > 0) then return '{"error":"locked"}'; end if;
  update public.docs set data = d || jsonb_build_object('shifts', coalesce(d -> 'shifts', '{}') || jsonb_build_object(sh, part)), gone = false where coll = 'days' and id = k;
  return '{"ok":true}';
end $$;

-- Proof for each report: photos and files in a private folder. Only the service can read or write that folder.
-- The list of files is kept with the day: {"proof": {"Morning": [{p, n, t, s, by, at}], "checks": [...]}}.
create function public.proof_save(store text, day text, slot text, item jsonb, remove boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || day; d jsonb; l jsonb;
begin
  insert into public.docs (coll, id, data) values ('days', k, jsonb_build_object('storeId', store, 'date', day)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'date', day) else data end into d from public.docs where coll = 'days' and id = k for update;
  select coalesce(jsonb_agg(x order by n), '[]') into l from jsonb_array_elements(coalesce(d -> 'proof' -> slot, '[]')) with ordinality t (x, n) where x ->> 'p' <> item ->> 'p';
  if not remove then if jsonb_array_length(l) >= 12 then return '{"error":"many"}'; end if; l := l || jsonb_build_array(item); end if;
  update public.docs set data = d || jsonb_build_object('proof', coalesce(d -> 'proof', '{}') || jsonb_build_object(slot, l)), gone = false where coll = 'days' and id = k;
  return jsonb_build_object('ok', true, 'list', l);
end $$;
create function private.proof_total() returns table (files bigint, bytes bigint) language sql stable security definer set search_path = '' as $$
  select count(*), coalesce(sum((x ->> 's')::bigint), 0) from public.docs, jsonb_each(data -> 'proof') e, jsonb_array_elements(e.value) x where coll = 'days' and jsonb_typeof(data -> 'proof') = 'object' and private.is_owner() $$;
create function public.proof_total() returns table (files bigint, bytes bigint) language sql stable security invoker set search_path = '' as $$ select * from private.proof_total() $$;
do $$ begin if to_regclass('storage.buckets') is not null then
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('proof', 'proof', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/csv', 'text/plain', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict (id) do nothing;
end if; end $$;

-- One line of the daily checklist, ticked by a shift incharge.
create function public.check_save(store text, day text, item text, val jsonb) returns jsonb language sql volatile security definer set search_path = '' as $$
  insert into public.docs as d (coll, id, data) values ('days', store || '_' || day, jsonb_build_object('storeId', store, 'date', day, 'checks', jsonb_build_object(item, val)))
  on conflict (coll, id) do update set data = private.deep(case when d.gone then '{}'::jsonb else d.data end, excluded.data), gone = false returning '{"ok":true}'::jsonb $$;

revoke execute on function public.proof_save(text, text, text, jsonb, boolean), public.proof_total(), private.proof_total(), public.check_save(text, text, text, jsonb), private.my_store(), private.is_boss(text), private.here(text), private.store_part(text, text, jsonb), private.check_ids(), private.follow_staff(), public.report_save(text, text, text, jsonb), public.staff_start(uuid, text) from public, anon, authenticated;
grant execute on function public.proof_total(), private.proof_total(), private.my_store(), private.here(text), private.store_part(text, text, jsonb) to authenticated;
grant execute on function public.proof_save(text, text, text, jsonb, boolean), public.check_save(text, text, text, jsonb), public.report_save(text, text, text, jsonb), public.staff_start(uuid, text) to service_role;
-- What the service reads and writes to keep every staff app up to date.
grant select on public.members, public.docs, public.shared to service_role;
grant insert, update on public.docs, public.shared to service_role;
commit;
