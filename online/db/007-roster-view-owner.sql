-- 1. Rosters: which shift each person works on each day of a week. The service saves them for a shift incharge, a manager or an owner with full control.
-- 2. An owner can have full control, or only look at everything and send messages.
-- 3. A store manager can send messages to the people of their store.
begin;

alter table public.members add column level text not null default 'full' check (level in ('full', 'view'));
alter table private.links add column level text check (level in ('full', 'view'));
create function private.is_full() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner' and level = 'full') $$;

-- Looking needs an owner. Adding, changing and removing needs full control.
drop policy "add" on public.docs; drop policy "change" on public.docs;
create policy "add" on public.docs for insert to authenticated with check ((select private.is_full()) or (not gone and private.store_part(coll, id, data)));
create policy "change" on public.docs for update to authenticated
  using ((select private.is_full()) or (not gone and private.store_part(coll, id, data)))
  with check ((select private.is_full()) or (not gone and private.store_part(coll, id, data)));
create policy "manager reads rosters" on public.docs for select to authenticated using (coll = 'rosters' and data ->> 'storeId' = (select private.my_store()));

-- Messages: every owner can send them. A manager can send them to their own store or to one person in it. Whoever sent one can take it back.
create function private.to_store(t jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select s is not null and t ->> 'storeId' = s and (coalesce(t ->> 'staffId', '') = '' or private.here(t ->> 'staffId')) from (select private.my_store() s) x $$;
create function private.my_notice(d jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select case when d -> 'by' ->> 'side' = 'o' then private.is_owner() else d -> 'by' ->> 'id' is not null and d -> 'by' ->> 'id' = private.my_staff() end $$;
drop policy "add" on public.shared; drop policy "owners change" on public.shared;
create policy "add" on public.shared for insert to authenticated with check (
  ((select private.is_full()) and (coll <> 'replies' or (data ->> 'kind' = 'letter' and data -> 'data' ->> 'paper' = 'true')))
  or (coll = 'notices' and not gone and ((select private.is_owner()) or ((select private.my_store()) is not null and private.to_store(data -> 'to'))))
  or (coll = 'replies' and staff_id = (select private.my_staff()) and not gone
      and data ->> 'kind' in ('read', 'rules', 'letter', 'request', 'side')
      and not (data ? 'status') and not (data ? 'answer') and coalesce(data -> 'data' ->> 'paper', '') = ''
      and coalesce(data -> 'data' ->> 'paid', '') = '' and pg_column_size(data) < 16000));
create policy "change" on public.shared for update to authenticated
  using ((select private.is_full()) or (coll = 'notices' and private.my_notice(data)))
  with check ((select private.is_full()) or (coll = 'notices' and (gone or (private.my_notice(data) and ((select private.is_owner()) or private.to_store(data -> 'to'))))));
create policy "manager reads messages of the store" on public.shared for select to authenticated using (
  (select private.my_store()) is not null and ((coll = 'notices' and (private.my_notice(data) or private.to_store(data -> 'to'))) or (coll = 'replies' and data ->> 'kind' = 'read' and private.here(staff_id))));

-- The server writes who sent a message.
create or replace function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int; m public.members;
begin
  new.at := clock_timestamp();
  if tg_table_name = 'shared' and new.coll = 'notices' and not new.gone and (select auth.uid()) is not null then
    if tg_op = 'UPDATE' and not old.gone then new.data := new.data || jsonb_build_object('by', old.data -> 'by');
    else
      select * into m from public.members where user_id = (select auth.uid());
      new.data := new.data || jsonb_build_object('by', case when m.role = 'owner' then '{"side": "o", "name": "Owner"}'::jsonb else jsonb_build_object('side', 'm', 'id', m.staff_id, 'name', (select data ->> 'name' from public.docs where coll = 'staff' and id = m.staff_id)) end);
      if m.role <> 'owner' then
        select count(*) into n from public.shared where coll = 'notices' and data -> 'by' ->> 'id' = m.staff_id and at > now() - interval '1 day'; if n >= 60 then raise exception 'Too many today' using errcode = 'P0001'; end if;
      end if;
    end if;
  end if;
  if tg_table_name = 'shared' and new.coll = 'replies' then
    if tg_op = 'INSERT' then
      new.data := new.data || jsonb_build_object('ts', floor(extract(epoch from clock_timestamp()) * 1000)::bigint);
      select count(*) into n from public.shared where staff_id = new.data ->> 'staffId' and coll = 'replies' and at > now() - interval '1 day';
      if n >= 150 then raise exception 'Too many today' using errcode = 'P0001'; end if;
    elsif (new.data - 'status' - 'answer' - 'answeredAt' - 'data') is distinct from (old.data - 'status' - 'answer' - 'answeredAt' - 'data')
       or ((new.data -> 'data') - 'paid') is distinct from ((old.data -> 'data') - 'paid')
       or (old.data ->> 'kind' <> 'request' and new.data is distinct from old.data) or new.gone then
      raise exception 'Staff answers cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- Logins and the help desk follow the same rule.
create or replace function private.end_login(person text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not (private.is_full() or (private.here(person) and not private.is_boss(person))) then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.members where staff_id = person;
end $$;
create or replace function public.staff_start(maker uuid, person text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; w public.members; p jsonb;
begin
  select * into w from public.members where user_id = maker and not must_change;
  if w.user_id is null or (w.role = 'owner' and w.level <> 'full') then return '{"error":"owner"}'; end if;
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false' and coalesce(data ->> 'team', '') not in ('house', 'guard');
  if w.role <> 'owner' and not (private.is_boss(w.staff_id) and coalesce(p ->> 'storeId', '') = w.store_id and w.store_id <> '' and not private.is_boss(person)) then return '{"error":"owner"}'; end if;
  if p is null then return '{"error":"person"}'; end if;
  select * into m from public.members where staff_id = person;
  return jsonb_build_object('user_id', m.user_id, 'login_id', m.login_id);
end $$;
create or replace function private.help_mine(ticket text, words text, state text) returns jsonb language sql volatile security definer set search_path = '' as $$
  select case when state is not null and private.is_owner() and not private.is_full() then '{"error":"owner"}'::jsonb else private.help_put((select auth.uid()), ticket, words, null, state) end $$;
create or replace function public.help_open(q jsonb) returns text language sql volatile security invoker set search_path = '' as $$
  select case when private.is_owner() and not private.is_full() then null else private.help_open(q) end $$;

-- One week of one store. `part` is {person: {date: shift, or O for a weekly off, or null to clear}}. People who are not in it stay as they were.
create function public.roster_save(u uuid, store text, week text, part jsonb, via text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || week; d jsonb; o jsonb; p text; v jsonb; n int := 0; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; m public.members; t jsonb;
begin
  perform set_config('app.quiet', '1', true);
  insert into public.docs (coll, id, data) values ('rosters', k, jsonb_build_object('storeId', store, 'week', week)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'week', week) else data end into d from public.docs where coll = 'rosters' and id = k for update;
  o := coalesce(d -> 'p', '{}'); t := coalesce(d -> 't', '{}');
  for p, v in select * from jsonb_each(part) loop
    v := jsonb_strip_nulls(private.deep(coalesce(o -> p, '{}'), v));
    if v is distinct from coalesce(o -> p, '{}') then n := n + 1; t := t || jsonb_build_object(p, ts); end if;
    if v = '{}' then o := o - p; else o := o || jsonb_build_object(p, v); end if;
  end loop;
  if n = 0 then return '{"ok":true,"n":0}'; end if;
  select * into m from public.members where user_id = u;
  update public.docs set gone = false, data = d || jsonb_build_object('p', o, 't', t, 'at', ts, 'by', jsonb_build_object('id', m.staff_id, 'name', case when m.role = 'owner' then 'Owner' else (select data ->> 'name' from public.docs where coll = 'staff' and id = m.staff_id) end)) where coll = 'rosters' and id = k;
  perform set_config('app.quiet', '', true);
  perform private.note('roster', 'saved', 'done', null, store, null, jsonb_build_object('week', week, 'n', n), jsonb_build_object('uid', u), via);
  return jsonb_build_object('ok', true, 'n', n);
end $$;
-- Once the week has begun, a person with one shift for the whole week has it as their usual shift from then on.
create function public.roster_apply(k text, moves jsonb) returns void language plpgsql volatile security definer set search_path = '' as $$
declare p text; v jsonb;
begin
  perform set_config('app.quiet', '1', true);
  for p, v in select * from jsonb_each(moves) loop update public.docs set data = data || v where coll = 'staff' and id = p and not gone and data || v is distinct from data; end loop;
  update public.docs set data = data || jsonb_build_object('used', data -> 'at') where coll = 'rosters' and id = k and not gone;
end $$;

-- Owners: who they are, and what each may do. Only an owner with full control sees or changes this, and never for themself.
create function private.owner_list() returns table (id uuid, email text, level text, joined_at timestamptz, me boolean) language sql stable security definer set search_path = '' as $$
  select m.user_id, u.email::text, m.level, m.joined_at, m.user_id = (select auth.uid()) from public.members m join auth.users u on u.id = m.user_id where m.role = 'owner' and private.is_full() order by m.joined_at $$;
create function public.owner_list() returns table (id uuid, email text, level text, joined_at timestamptz, me boolean) language sql stable security invoker set search_path = '' as $$ select * from private.owner_list() $$;
create function private.owner_level(who uuid, lvl text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_full() or who = (select auth.uid()) or lvl not in ('full', 'view') then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.members set level = lvl where user_id = who and role = 'owner'; if not found then raise exception 'Not found'; end if;
  perform private.note('manager', 'owner', 'done', null, null, null, jsonb_build_object('name', (select email from auth.users where id = who), 'type', lvl));
end $$;
create function public.owner_level(who uuid, lvl text) returns void language sql volatile security invoker set search_path = '' as $$ select private.owner_level(who, lvl) $$;
create function private.owner_link(h text, lvl text) returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare x timestamptz := now() + interval '3 days';
begin
  if not private.is_full() or h !~ '^[0-9a-f]{64}$' or lvl not in ('full', 'view') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if (select count(*) from private.links where role = 'owner' and created_at > now() - interval '1 day') >= 10 then raise exception 'Too many today' using errcode = 'P0001'; end if;
  insert into private.links (hash, role, level, expires_at) values (h, 'owner', lvl, x); perform private.note('manager', 'link', 'done', null, null, null, jsonb_build_object('type', lvl)); return x;
end $$;
create function public.owner_link(h text, lvl text) returns timestamptz language sql volatile security invoker set search_path = '' as $$ select private.owner_link(h, lvl) $$;
-- A new owner gets what their link says. An older link without it means looking only, once someone has full control.
create function private.owner_first() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'owner' then new.level := coalesce((select l.level from private.links l where l.role = 'owner' and l.used_at = now() order by l.created_at desc limit 1), case when exists (select 1 from public.members where role = 'owner' and level = 'full') then 'view' else 'full' end); end if;
  return new;
end $$;
create trigger owner_first before insert on public.members for each row execute function private.owner_first();

revoke execute on function private.is_full(), private.to_store(jsonb), private.my_notice(jsonb), private.stamp(), private.end_login(text), public.staff_start(uuid, text), private.help_mine(text, text, text), public.help_open(jsonb), public.roster_save(uuid, text, text, jsonb, text), public.roster_apply(text, jsonb), private.owner_list(), public.owner_list(), private.owner_level(uuid, text), public.owner_level(uuid, text), private.owner_link(text, text), public.owner_link(text, text), private.owner_first() from public, anon, authenticated;
grant execute on function private.is_full(), private.to_store(jsonb), private.my_notice(jsonb), private.end_login(text), private.help_mine(text, text, text), public.help_open(jsonb), private.owner_list(), public.owner_list(), private.owner_level(uuid, text), public.owner_level(uuid, text), private.owner_link(text, text), public.owner_link(text, text) to authenticated;
grant execute on function public.staff_start(uuid, text), public.roster_save(uuid, text, text, jsonb, text), public.roster_apply(text, jsonb) to service_role;
commit;
