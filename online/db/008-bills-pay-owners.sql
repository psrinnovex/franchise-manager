-- 1. Owners for each store. One main account, the first owner with full control, adds and removes owners.
--    An owner can be tied to some stores: then they see only those stores, and only look and send messages.
-- 2. Zepto's bills, invoices, business details and salary payments: owners only. The activity log notes them.
begin;

alter table public.members add column stores text[], add column main boolean not null default false;
alter table private.links add column stores text[];
alter table public.members add constraint owner_stores check (stores is null or (role = 'owner' and level = 'view' and cardinality(stores) between 1 and 200));
alter table public.members add constraint main_full check (not main or (role = 'owner' and level = 'full'));
update public.members set main = true where user_id = (select user_id from public.members where role = 'owner' and level = 'full' order by joined_at limit 1);
create unique index one_main on public.members (main) where main;

-- is_owner: an owner of every store. my_stores: the stores of an owner who is tied to some. is_main: the main account.
create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner' and stores is null) $$;
create function private.is_main() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner' and main) $$;
create function private.my_stores() returns text[] language sql stable security definer set search_path = '' as
$$ select stores from public.members where user_id = (select auth.uid()) and role = 'owner' $$;
create function private.owns(person text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.docs d join public.members m on m.user_id = (select auth.uid()) and m.role = 'owner' where d.coll = 'staff' and d.id = person and not d.gone and d.data ->> 'storeId' = any (m.stores)) $$;
create function private.owns_biz(b text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.docs d join public.members m on m.user_id = (select auth.uid()) and m.role = 'owner' where d.coll = 'stores' and not d.gone and d.id = any (m.stores) and d.data ->> 'biz' = b) $$;

create policy "owner of some stores reads them" on public.docs for select to authenticated using (
  (select private.my_stores()) is not null and case
    when coll in ('stores', 'money') then id = any ((select private.my_stores())::text[])
    when coll in ('days', 'rosters', 'closed', 'wins', 'bills', 'wages') then split_part(id, '_', 1) = any ((select private.my_stores())::text[])
    when coll in ('staff', 'costs', 'payouts', 'papers', 'licences', 'tasks', 'invoices', 'proofs') then data ->> 'storeId' = any ((select private.my_stores())::text[])
    when coll in ('pay', 'ids', 'letters', 'managers', 'final') then private.owns(id)
    when coll in ('advances', 'warnings') then private.owns(data ->> 'staffId')
    when coll = 'biz' then private.owns_biz(id)
    when coll = 'settings' then id = 'app'
    else false end);

-- Messages of an owner tied to some stores: to those stores, or to one person in them.
create function private.owner_to(t jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select s is not null and (coalesce(t ->> 'storeId', '') = any (s) or (coalesce(t ->> 'storeId', '') = '' and coalesce(t ->> 'staffId', '') <> '')) and (coalesce(t ->> 'staffId', '') = '' or private.owns(t ->> 'staffId')) from (select private.my_stores() s) x $$;
create or replace function private.my_notice(d jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select case when d -> 'by' ->> 'side' = 'o' then private.is_owner() or d -> 'by' ->> 'u' = (select auth.uid())::text else d -> 'by' ->> 'id' is not null and d -> 'by' ->> 'id' = private.my_staff() end $$;
create policy "owner of some stores reads" on public.shared for select to authenticated using (
  (select private.my_stores()) is not null and case coll when 'policy' then true when 'notices' then (coalesce(data -> 'to' ->> 'storeId', '') = '' and coalesce(data -> 'to' ->> 'staffId', '') = '') or private.owner_to(data -> 'to') else private.owns(staff_id) end);
create policy "owner of some stores sends" on public.shared for insert to authenticated with check (coll = 'notices' and not gone and private.owner_to(data -> 'to'));
create policy "owner of some stores takes back" on public.shared for update to authenticated
  using (coll = 'notices' and (select private.my_stores()) is not null and private.my_notice(data)) with check (coll = 'notices' and (select private.my_stores()) is not null and private.my_notice(data) and (gone or private.owner_to(data -> 'to')));
create policy "owner of some stores reads" on public.help for select to authenticated using (store_id = any ((select private.my_stores())::text[]));
create policy "owner of some stores reads" on public.logs for select to authenticated using (store_id = any ((select private.my_stores())::text[]));

-- The server writes who sent a message. An owner tied to some stores is noted, so they can take it back.
create or replace function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int; m public.members;
begin
  new.at := clock_timestamp();
  if tg_table_name = 'shared' and new.coll = 'notices' and (select auth.uid()) is not null then
    if tg_op = 'UPDATE' and not old.gone then new.data := new.data || jsonb_build_object('by', old.data -> 'by');
    elsif not new.gone then
      select * into m from public.members where user_id = (select auth.uid());
      new.data := new.data || jsonb_build_object('by', case when m.role = 'owner' then '{"side": "o", "name": "Owner"}'::jsonb || case when m.stores is null then '{}' else jsonb_build_object('u', m.user_id) end else jsonb_build_object('side', 'm', 'id', m.staff_id, 'name', (select data ->> 'name' from public.docs where coll = 'staff' and id = m.staff_id)) end);
      if m.role <> 'owner' or m.stores is not null then
        select count(*) into n from public.shared where coll = 'notices' and coalesce(data -> 'by' ->> 'id', data -> 'by' ->> 'u') = coalesce(m.staff_id, m.user_id::text) and at > now() - interval '1 day'; if n >= 60 then raise exception 'Too many today' using errcode = 'P0001'; end if;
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

-- The help desk: such an owner answers only for their own stores, and like every owner who may only look, cannot open or close anything.
create or replace function private.help_side(u uuid, d jsonb) returns text language sql stable security definer set search_path = '' as $$
  select case when d is null then null when m.role = 'owner' then case when m.stores is null or d ->> 'storeId' = any (m.stores) then 'o' end when d ->> 'kind' = 'ask' and d ->> 'staffId' = m.staff_id then 's'
    when coalesce(d ->> 'priv', '') <> 'true' and d ->> 'storeId' = m.store_id and m.store_id <> '' and private.is_boss(m.staff_id) then 'm' end
  from public.members m where m.user_id = u and not m.must_change $$;
create function private.looks_only() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner' and level <> 'full') $$;
create or replace function private.help_mine(ticket text, words text, state text) returns jsonb language sql volatile security definer set search_path = '' as $$
  select case when state is not null and private.looks_only() then '{"error":"owner"}'::jsonb else private.help_put((select auth.uid()), ticket, words, null, state) end $$;
create or replace function public.help_open(q jsonb) returns text language sql volatile security invoker set search_path = '' as $$
  select case when private.looks_only() then null else private.help_open(q) end $$;
create or replace function private.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, made_at timestamptz) language sql stable security definer set search_path = '' as $$
  select m.staff_id, m.login_id, m.joined_at, case when m.must_change then m.temp_until end, m.made_at from public.members m where m.role = 'staff' and (private.is_owner() or private.here(m.staff_id) or private.owns(m.staff_id)) $$;

/* ---------- owners: only the main account sees and changes the list ---------- */
drop function public.owner_list(); drop function private.owner_list();
create function private.owner_list() returns table (id uuid, email text, level text, stores text[], joined_at timestamptz, me boolean) language sql stable security definer set search_path = '' as $$
  select m.user_id, u.email::text, m.level, m.stores, m.joined_at, m.user_id = (select auth.uid()) from public.members m join auth.users u on u.id = m.user_id where m.role = 'owner' and private.is_main() order by m.joined_at $$;
create function public.owner_list() returns table (id uuid, email text, level text, stores text[], joined_at timestamptz, me boolean) language sql stable security invoker set search_path = '' as $$ select * from private.owner_list() $$;
create function private.real_stores(st text[]) returns boolean language sql stable security definer set search_path = '' as $$
  select st is null or (cardinality(st) between 1 and 200 and not exists (select 1 from unnest(st) x where not exists (select 1 from public.docs where coll = 'stores' and id = x and not gone))) $$;
create function private.owner_set(who uuid, lvl text, st text[]) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_main() or who = (select auth.uid()) or lvl not in ('full', 'view') or (lvl = 'full' and st is not null) or not private.real_stores(st) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.members set level = lvl, stores = st where user_id = who and role = 'owner' and not main; if not found then raise exception 'Not found'; end if;
  perform private.note('manager', 'owner', 'done', null, case when cardinality(st) = 1 then st[1] end, null, jsonb_build_object('name', (select email from auth.users where id = who), 'type', lvl, 'n', cardinality(st)));
end $$;
create function public.owner_set(who uuid, lvl text, st text[]) returns void language sql volatile security invoker set search_path = '' as $$ select private.owner_set(who, lvl, st) $$;
create or replace function private.owner_level(who uuid, lvl text) returns void language sql volatile security definer set search_path = '' as $$ select private.owner_set(who, lvl, null) $$;
create function private.owner_drop(who uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare e text;
begin
  if not private.is_main() or who = (select auth.uid()) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select email into e from auth.users where id = who; delete from public.members where user_id = who and role = 'owner' and not main; if not found then raise exception 'Not found'; end if;
  perform private.note('manager', 'dropped', 'removed', null, null, null, jsonb_build_object('name', e));
end $$;
create function public.owner_drop(who uuid) returns void language sql volatile security invoker set search_path = '' as $$ select private.owner_drop(who) $$;
drop function public.owner_link(text, text); drop function private.owner_link(text, text);
create function private.owner_link(h text, lvl text, st text[]) returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare x timestamptz := now() + interval '3 days';
begin
  if not private.is_main() or h !~ '^[0-9a-f]{64}$' or lvl not in ('full', 'view') or (lvl = 'full' and st is not null) or not private.real_stores(st) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if (select count(*) from private.links where role = 'owner' and created_at > now() - interval '1 day') >= 10 then raise exception 'Too many today' using errcode = 'P0001'; end if;
  insert into private.links (hash, role, level, stores, expires_at) values (h, 'owner', lvl, st, x); perform private.note('manager', 'link', 'done', null, case when cardinality(st) = 1 then st[1] end, null, jsonb_build_object('type', lvl, 'n', cardinality(st))); return x;
end $$;
create function public.owner_link(h text, lvl text, st text[] default null) returns timestamptz language sql volatile security invoker set search_path = '' as $$ select private.owner_link(h, lvl, st) $$;
-- A new owner gets what their link says. The first owner of all is the main account.
create or replace function private.owner_first() returns trigger language plpgsql security definer set search_path = '' as $$
declare l private.links;
begin
  if new.role = 'owner' then
    select * into l from private.links where role = 'owner' and used_at = now() order by created_at desc limit 1;
    new.main := not exists (select 1 from public.members where main); new.level := case when new.main then 'full' else coalesce(l.level, 'view') end; new.stores := case when new.main or new.level = 'full' then null else l.stores end;
  end if;
  return new;
end $$;

/* ---------- the activity log for bills, invoices and payments ---------- */
create function private.note_money() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; c text := new.coll; st text; k text; a jsonb; b jsonb; x jsonb; r text := new.coll || '/' || new.id; act text; q jsonb;
begin
  begin
    if tg_op = 'UPDATE' and not old.gone then o := old.data; end if; if not new.gone then n := new.data; end if;
    if o is not distinct from n then return null; end if; x := coalesce(n, o); st := x ->> 'storeId'; act := case when n is null then 'removed' when o is null then 'added' else 'changed' end;
    if c = 'bills' then
      if act = 'changed' and n -> 'got' is distinct from o -> 'got' then act := case when n -> 'got' is null or n -> 'got' = 'null' then 'notcame' else 'came' end; elsif act = 'changed' and n -> 'gstDone' is distinct from o -> 'gstDone' then act := case when n ->> 'gstDone' is null then 'gstopen' else 'gst' end; end if;
      perform private.note('bill', act, case act when 'removed' then 'removed' when 'came' then 'paid' when 'gst' then 'paid' else 'done' end, null, st, r, jsonb_build_object('month', x ->> 'month', 'amount', case act when 'came' then n -> 'got' -> 'amount' when 'gst' then n -> 'gstPaid' else x -> 'net' end));
    elsif c = 'invoices' then
      if act = 'changed' and n ->> 'void' is distinct from o ->> 'void' then act := 'void'; end if;
      perform private.note('invoice', act, case when act in ('removed', 'void') then 'removed' else 'done' end, null, st, r, jsonb_build_object('name', x ->> 'no', 'month', x ->> 'month', 'amount', x -> 'total'));
    elsif c = 'biz' then perform private.note('biz', act, case act when 'removed' then 'removed' else 'done' end, null, null, r, jsonb_build_object('name', x ->> 'name'));
    elsif c = 'wages' then
      for k in select unnest(private.diff(o -> 'p', n -> 'p')) loop
        a := coalesce(o -> 'p' -> k, '[]'); b := coalesce(n -> 'p' -> k, '[]');
        for q in select y from jsonb_array_elements(b) y where not a @> jsonb_build_array(y) loop perform private.note('salary', 'given', 'paid', k, st, null, jsonb_build_object('month', x ->> 'month', 'amount', q -> 'a', 'type', q ->> 'how')); end loop;
        for q in select y from jsonb_array_elements(a) y where not b @> jsonb_build_array(y) loop perform private.note('salary', 'taken', 'removed', k, st, null, jsonb_build_object('month', x ->> 'month', 'amount', q -> 'a', 'type', q ->> 'how')); end loop;
      end loop;
    end if;
  exception when others then raise warning 'activity log: %', sqlerrm; end;
  return null;
end $$;
create trigger note_money after insert or update on public.docs for each row when (new.coll in ('bills', 'invoices', 'biz', 'wages')) execute function private.note_money();

-- An invoice that was sent cannot be changed or deleted, only cancelled. One number is never given to two months.
create function private.keep_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.gone then return new; end if;
  if old.data ->> 'sent' is not null and (new.gone or (new.data - 'void' - 'why') is distinct from (old.data - 'void' - 'why') or (old.data ->> 'void' is not null and new.data ->> 'void' is null)) then raise exception 'A sent invoice cannot be changed' using errcode = '42501'; end if;
  if not new.gone and (new.data ->> 'month', new.data ->> 'storeId') is distinct from (old.data ->> 'month', old.data ->> 'storeId') then raise exception 'This invoice number is used' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger keep_invoice before update on public.docs for each row when (new.coll = 'invoices') execute function private.keep_invoice();

revoke execute on function private.is_main(), private.my_stores(), private.owns(text), private.owns_biz(text), private.owner_to(jsonb), private.my_notice(jsonb), private.stamp(), private.help_side(uuid, jsonb), private.looks_only(), private.help_mine(text, text, text), public.help_open(jsonb), private.access_list(), private.owner_list(), public.owner_list(), private.real_stores(text[]), private.owner_set(uuid, text, text[]), public.owner_set(uuid, text, text[]),
  private.owner_level(uuid, text), private.owner_drop(uuid), public.owner_drop(uuid), private.owner_link(text, text, text[]), public.owner_link(text, text, text[]), private.owner_first(), private.note_money(), private.keep_invoice() from public, anon, authenticated;
grant execute on function private.is_main(), private.my_stores(), private.owns(text), private.owns_biz(text), private.owner_to(jsonb), private.my_notice(jsonb), private.looks_only(), private.help_mine(text, text, text), public.help_open(jsonb), private.access_list(), private.owner_list(), public.owner_list(), private.owner_set(uuid, text, text[]), public.owner_set(uuid, text, text[]), private.owner_level(uuid, text),
  private.owner_drop(uuid), public.owner_drop(uuid), private.owner_link(text, text, text[]), public.owner_link(text, text, text[]) to authenticated;
commit;
