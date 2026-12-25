-- 1. Housekeeping staff and security guards: no login. The store's manager may read their salary and advances, and nobody else's.
-- 2. Papers: copies of PAN, bank and other papers in the closed folder. The list is written only by the service.
-- 3. Leaving: the notice period is kept with the person, and the final pay is kept apart, for the owners only.
-- 4. Help desk: questions from staff and issues noted by managers and owners, with live messages.
begin;

create function private.support(person text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.docs where coll = 'staff' and id = person and not gone and data ->> 'team' in ('house', 'guard') and data ->> 'storeId' = private.my_store()) $$;
create policy "manager reads support pay" on public.docs for select to authenticated using (
  (select private.my_store()) is not null and ((coll in ('pay', 'final') and private.support(id)) or (coll = 'advances' and private.support(data ->> 'staffId')) or (coll = 'papers' and private.here(id))));

-- Housekeeping and security never get a login. Moving someone to those teams stops the login they had.
create or replace function private.follow_staff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.gone or new.data ->> 'active' = 'false' or new.data ->> 'team' in ('house', 'guard') then
    delete from public.members where staff_id = new.id;
    update public.docs set data = '{}', gone = true where coll = 'managers' and id = new.id and not gone;
  else update public.members set store_id = new.data ->> 'storeId', team = new.data ->> 'team', shift = new.data ->> 'shift' where staff_id = new.id; end if;
  return new;
end $$;
create or replace function public.staff_start(maker uuid, person text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; w public.members; p jsonb;
begin
  select * into w from public.members where user_id = maker and not must_change;
  if w.user_id is null then return '{"error":"owner"}'; end if;
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false' and coalesce(data ->> 'team', '') not in ('house', 'guard');
  if w.role <> 'owner' and not (private.is_boss(w.staff_id) and coalesce(p ->> 'storeId', '') = w.store_id and w.store_id <> '' and not private.is_boss(person)) then return '{"error":"owner"}'; end if;
  if p is null then return '{"error":"person"}'; end if;
  select * into m from public.members where staff_id = person;
  return jsonb_build_object('user_id', m.user_id, 'login_id', m.login_id);
end $$;

-- One paper added to, or taken off, a person's list. An Aadhaar copy is refused.
create function public.paper_save(person text, item jsonb, remove boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; d jsonb; l jsonb;
begin
  select data into p from public.docs where coll = 'staff' and id = person and not gone; if p is null then return '{"error":"person"}'; end if;
  if not remove and item ->> 'k' not in ('pan', 'bank', 'photos', 'address', 'education', 'relieving', 'uan', 'police', 'resign') then return '{"error":"file"}'; end if;
  perform set_config('app.by', case when remove then (item - 'p')::text else '' end, true);
  insert into public.docs (coll, id, data) values ('papers', person, jsonb_build_object('storeId', p ->> 'storeId')) on conflict (coll, id) do nothing;
  select case when gone then '{}'::jsonb else data end into d from public.docs where coll = 'papers' and id = person for update;
  select coalesce(jsonb_agg(x order by n), '[]') into l from jsonb_array_elements(coalesce(d -> 'list', '[]')) with ordinality t (x, n) where x ->> 'p' <> item ->> 'p';
  if not remove then if jsonb_array_length(l) >= 20 then return '{"error":"many"}'; end if; l := l || jsonb_build_array(item); end if;
  update public.docs set data = jsonb_build_object('storeId', p ->> 'storeId', 'list', l), gone = false where coll = 'papers' and id = person;
  return jsonb_build_object('ok', true, 'list', l);
end $$;

/* ---------- help desk ---------- */
create sequence private.help_no;
create table public.help (
  coll text not null check (coll in ('tickets', 'chats')),
  id text not null check (id ~ '^[a-z0-9.]{1,60}$'),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  staff_id text generated always as (data ->> 'staffId') stored,
  store_id text generated always as (data ->> 'storeId') stored,
  gone boolean not null default false,
  at timestamptz not null default clock_timestamp(),
  primary key (coll, id)
);
create index help_at on public.help (at);
create index help_staff on public.help (staff_id, at);
create index help_store on public.help (store_id, at);
create index help_chat on public.help ((data ->> 't'), at) where coll = 'chats';
alter table public.help enable row level security;
revoke all on public.help from anon, authenticated, public;
grant select on public.help to authenticated, service_role;
-- Owners see everything. A person sees only what they asked themself, never an issue noted about them.
-- A manager sees their own store, but not what was sent only to the owners.
create policy "read" on public.help for select to authenticated using (
  (select private.is_owner())
  or (staff_id = (select private.my_staff()) and data ->> 'kind' = 'ask')
  or (store_id = (select private.my_store()) and coalesce(data ->> 'priv', '') <> 'true'));

-- Which side of a ticket someone is on: s (the person), m (manager), o (owner), or nothing.
create function private.help_side(u uuid, d jsonb) returns text language sql stable security definer set search_path = '' as $$
  select case when d is null then null when m.role = 'owner' then 'o' when d ->> 'kind' = 'ask' and d ->> 'staffId' = m.staff_id then 's'
    when coalesce(d ->> 'priv', '') <> 'true' and d ->> 'storeId' = m.store_id and m.store_id <> '' and private.is_boss(m.staff_id) then 'm' end
  from public.members m where m.user_id = u and not m.must_change $$;
create function private.help_name(u uuid, side text) returns text language sql stable security definer set search_path = '' as $$
  select case when side = 'o' then 'Owner' else (select d.data ->> 'name' from public.members m join public.docs d on d.coll = 'staff' and d.id = m.staff_id where m.user_id = u) end $$;

-- A new ticket. `ask` is from the person themself. `issue` is a note by a manager or owner about a person or the store.
create function private.help_open(q jsonb) returns text language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); m public.members; s jsonb; k text := q ->> 'kind'; who text; st text; side text; x text := btrim(coalesce(q ->> 'text', '')); y text := coalesce(q ->> 'type', ''); i text; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; pv boolean;
begin
  select * into m from public.members where user_id = u and not must_change; if m.user_id is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  if length(x) not between 2 and 2000 or y !~ '^[a-z]{2,12}$' then raise exception 'Check the message' using errcode = '22023'; end if;
  if (select count(*) from public.help where coll = 'tickets' and data -> 'by' ->> 'u' = u::text and at > now() - interval '1 day') >= 40 then raise exception 'Too many today' using errcode = 'P0001'; end if;
  if k = 'ask' then if m.role <> 'staff' then raise exception 'Not allowed' using errcode = '42501'; end if; who := m.staff_id; side := 's';
  elsif k = 'issue' then who := nullif(q ->> 'staffId', ''); side := case when m.role = 'owner' then 'o' when private.is_boss(m.staff_id) then 'm' end; if side is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  else raise exception 'Not allowed' using errcode = '42501'; end if;
  if who is not null then select data into s from public.docs where coll = 'staff' and id = who and not gone; if s is null then raise exception 'Person not found' using errcode = '22023'; end if; end if;
  st := coalesce(s ->> 'storeId', q ->> 'storeId'); if side = 'm' and st is distinct from m.store_id then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.docs where coll = 'stores' and id = st and not gone) then raise exception 'Store not found' using errcode = '22023'; end if;
  pv := (side <> 'm' and coalesce(q ->> 'priv', '') = 'true') or (who is not null and private.is_boss(who) and side <> 'm') or (side = 's' and private.is_boss(who));
  i := 'h' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  insert into public.help (coll, id, data) values ('tickets', i, jsonb_strip_nulls(jsonb_build_object('no', nextval('private.help_no'), 'kind', k, 'type', y, 'text', x, 'staffId', who, 'storeId', st, 'name', s ->> 'name', 'team', s ->> 'team', 'shift', nullif(s ->> 'shift', ''),
    'priv', pv, 'status', 'open', 'ts', ts, 'n', 0, 'by', jsonb_build_object('u', u, 'side', side, 'name', private.help_name(u, side)), 'last', jsonb_build_object('side', side, 'name', private.help_name(u, side), 'text', left(x, 160), 'ts', ts), 'seen', jsonb_build_object(side, ts))));
  perform private.note('help', case k when 'ask' then 'asked' else 'noted' end, 'waiting', who, st, 'help/' || i, jsonb_build_object('type', y, 'name', left(x, 80)), jsonb_build_object('uid', u), case side when 's' then 'staff' else 'owner' end);
  return i;
end $$;

-- A message, a photo or a new status. An answer starts the work by itself, and a message from the person opens a solved one again.
create function private.help_put(u uuid, ticket text, words text, file jsonb, state text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; side text; x text := btrim(coalesce(words, '')); ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; n int; s text; nm text; base jsonb;
begin
  select data into d from public.help where coll = 'tickets' and id = ticket and not gone for update; if d is null then return '{"error":"gone"}'; end if;
  side := private.help_side(u, d); if side is null then return '{"error":"owner"}'; end if;
  if length(x) > 2000 or (x = '' and file is null and state is null) or (state is not null and state not in ('open', 'work', 'done')) or (side = 's' and state = 'work') then return '{"error":"text"}'; end if;
  if (select count(*) from public.help where coll = 'chats' and data ->> 'u' = u::text and at > now() - interval '1 hour') >= 150 then return '{"error":"many"}'; end if;
  nm := private.help_name(u, side); n := (d ->> 'n')::int; base := jsonb_strip_nulls(jsonb_build_object('t', ticket, 'staffId', d ->> 'staffId', 'storeId', d ->> 'storeId', 'kind', d ->> 'kind', 'priv', d -> 'priv', 'u', u, 'side', side, 'name', nm));
  if x <> '' or file is not null then n := n + 1; insert into public.help (coll, id, data) values ('chats', ticket || '.' || lpad(n::text, 5, '0'), base || jsonb_strip_nulls(jsonb_build_object('ts', ts, 'text', nullif(x, ''), 'file', file)));
    d := d || jsonb_build_object('last', jsonb_build_object('side', side, 'name', nm, 'text', case when x <> '' then left(x, 160) else '' end, 'photo', file is not null, 'ts', ts)); end if;
  s := coalesce(state, case when side = 's' and d ->> 'status' = 'done' then 'open' when side <> 's' and d ->> 'status' = 'open' and d ->> 'kind' = 'ask' then 'work' end);
  if s is not null and s <> d ->> 'status' then
    n := n + 1; insert into public.help (coll, id, data) values ('chats', ticket || '.' || lpad(n::text, 5, '0'), base || jsonb_build_object('ts', ts + 1, 'state', s));
    d := d || jsonb_build_object('status', s) || case when s = 'done' then jsonb_build_object('doneAt', ts, 'doneBy', nm) else '{}' end;
    update public.logs set status = case s when 'done' then 'done' else status end where ref = 'help/' || ticket and status = 'waiting';
    perform private.note('help', case s when 'done' then 'solved' when 'work' then 'working' else 'reopened' end, case s when 'open' then 'waiting' else 'done' end, d ->> 'staffId', d ->> 'storeId', case s when 'open' then 'help/' || ticket end, jsonb_build_object('type', d ->> 'type', 'name', left(d ->> 'text', 80)), jsonb_build_object('uid', u), case side when 's' then 'staff' else 'owner' end);
  end if;
  update public.help set data = d || jsonb_build_object('n', n, 'seen', coalesce(d -> 'seen', '{}') || jsonb_build_object(side, ts + 1)), at = clock_timestamp() where coll = 'tickets' and id = ticket;
  return '{"ok":true}';
end $$;
create function private.help_seen(ticket text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; side text;
begin
  select data into d from public.help where coll = 'tickets' and id = ticket and not gone for update; side := private.help_side((select auth.uid()), d);
  if side is null or coalesce((d -> 'seen' ->> side)::bigint, 0) >= (d -> 'last' ->> 'ts')::bigint then return; end if;
  update public.help set data = jsonb_set(d, array['seen', side], to_jsonb(floor(extract(epoch from clock_timestamp()) * 1000)::bigint)), at = clock_timestamp() where coll = 'tickets' and id = ticket;
end $$;
-- Only the owners can remove a ticket. The service removes its photos first.
create function public.help_drop(u uuid, ticket text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; k jsonb;
begin
  select data into d from public.help where coll = 'tickets' and id = ticket and not gone for update; if d is null or private.help_side(u, d) is distinct from 'o' then return '{"error":"owner"}'; end if;
  k := jsonb_strip_nulls(jsonb_build_object('staffId', d ->> 'staffId', 'storeId', d ->> 'storeId', 'kind', d ->> 'kind', 'priv', d -> 'priv'));
  update public.help set data = k || jsonb_build_object('t', ticket), gone = true, at = clock_timestamp() where coll = 'chats' and data ->> 't' = ticket;
  update public.help set data = k, gone = true, at = clock_timestamp() where coll = 'tickets' and id = ticket;
  update public.logs set status = 'done' where ref = 'help/' || ticket and status = 'waiting';
  perform private.note('help', 'removed', 'removed', d ->> 'staffId', d ->> 'storeId', null, jsonb_build_object('type', d ->> 'type', 'name', left(d ->> 'text', 80)), jsonb_build_object('uid', u), 'owner');
  return '{"ok":true}';
end $$;
create function public.help_open(q jsonb) returns text language sql volatile security invoker set search_path = '' as $$ select private.help_open(q) $$;
create function private.help_mine(ticket text, words text, state text) returns jsonb language sql volatile security definer set search_path = '' as $$ select private.help_put((select auth.uid()), ticket, words, null, state) $$;
create function public.help_say(ticket text, words text, state text) returns jsonb language sql volatile security invoker set search_path = '' as $$ select private.help_mine(ticket, words, state) $$;
create function public.help_seen(ticket text) returns void language sql volatile security invoker set search_path = '' as $$ select private.help_seen(ticket) $$;
-- Used only by the service, which has checked the photo.
create function public.help_photo(u uuid, ticket text, words text, item jsonb) returns jsonb language sql volatile security definer set search_path = '' as $$ select private.help_put(u, ticket, words, item, null) $$;
create function public.help_who(u uuid, ticket text) returns text language sql stable security definer set search_path = '' as $$ select private.help_side(u, (select data from public.help where coll = 'tickets' and id = ticket and not gone)) $$;

/* ---------- the activity log also notes leaving, final pay, papers and attendance of support staff ---------- */
create or replace function private.note_docs() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; c text := new.coll; k text; a jsonb; b jsonb; x jsonb; r text; t text; ks text[]; act text; st text; i int;
begin
  begin
    if tg_op = 'UPDATE' and not old.gone then o := old.data; end if; if not new.gone then n := new.data; end if;
    if o is not distinct from n then return null; end if;
    act := case when n is null then 'removed' when o is null then 'added' else 'changed' end; x := coalesce(n, o); r := c || '/' || new.id; st := x ->> 'storeId'; ks := private.diff(o, n);

    if c = 'days' then
      for k in select jsonb_object_keys(coalesce(n -> 'shifts', '{}')) loop
        a := o -> 'shifts' -> k; b := n -> 'shifts' -> k; if a is not distinct from b or b = 'null' then continue; end if;
        t := r || '/' || k; x := jsonb_build_object('shift', k, 'date', n ->> 'date', 'orders', b -> 'orders');
        if coalesce((b ->> 'done')::numeric, 0) = 0 then perform private.note('report', 'draft', 'draft', null, st, t, x, b -> 'by');
        elsif (a - 'ok') is not distinct from (b - 'ok') then
          if b ->> 'ok' is not null then update public.logs set status = 'checked' where ref = t and status = 'waiting'; perform private.note('report', 'checked', 'checked', b -> 'by' ->> 'id', st, t, x); end if;
        else
          update public.logs set status = 'done' where ref = t and status = 'waiting';
          perform private.note('report', case when coalesce((a ->> 'done')::numeric, 0) > 0 then 'changed' else 'sent' end, case when b -> 'by' ->> 'k' in ('s', 'm') and b ->> 'ok' is null then 'waiting' else 'done' end, null, st, t, x, b -> 'by', case when b -> 'by' ->> 'k' = 's' and auth.uid() is null then 'staff' end);
        end if;
      end loop;
      for k in select jsonb_object_keys(coalesce(n -> 'proof', '{}')) loop
        a := coalesce(o -> 'proof' -> k, '[]'); b := coalesce(n -> 'proof' -> k, '[]'); if a = b then continue; end if;
        x := jsonb_build_object('shift', k, 'date', n ->> 'date', 'n', jsonb_array_length(b));
        if jsonb_array_length(b) > jsonb_array_length(a) then perform private.note('proof', 'added', 'done', null, st, r || '/' || k, x || jsonb_build_object('file', b -> -1 ->> 'n'), private.by_file(b -> -1), case when b -> -1 ->> 'who' <> 'owner' and not private.is_boss(b -> -1 ->> 'who') then 'staff' end);
        else perform private.note('proof', 'removed', 'removed', null, st, r || '/' || k, x, private.by_file(nullif(current_setting('app.by', true), '')::jsonb)); end if;
      end loop;
      ks := private.diff(o -> 'support', n -> 'support');
      if cardinality(ks) > 0 then
        select count(*) into i from jsonb_each(coalesce(n -> 'support', '{}')) e where e.value ->> 'a' is not null; x := jsonb_build_object('date', n ->> 'date', 'n', i);
        update public.logs set at = clock_timestamp(), d = d || x where id = (select l.id from public.logs l where l.ref = r || '/support' and l.at > now() - interval '3 hours' and l.who is not distinct from (select case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end from public.members m where m.user_id = auth.uid()) order by l.id desc limit 1);
        if not found then perform private.note('support', 'marked', 'done', null, st, r || '/support', x); end if;
      end if;
      ks := private.diff(o -> 'checks', n -> 'checks');
      if cardinality(ks) > 0 then
        b := n -> 'checks' -> ks[1]; select count(*) into i from jsonb_each(coalesce(n -> 'checks', '{}')) e where e.value ->> 'v' is not null; x := jsonb_build_object('date', n ->> 'date', 'n', i);
        -- Ticks made one after another are one line, not twelve.
        update public.logs set at = clock_timestamp(), d = d || x where id = (select l.id from public.logs l where l.ref = r || '/checks' and l.kind = 'checklist' and l.at > now() - interval '3 hours' and l.who is not distinct from coalesce((select case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end from public.members m where m.user_id = auth.uid()), b ->> 'by') order by l.id desc limit 1);
        if not found then perform private.note('checklist', 'ticked', 'done', null, st, r || '/checks', x, jsonb_build_object('id', b ->> 'by', 'name', b ->> 'who'), case when auth.uid() is null then 'staff' end); end if;
      end if;
    elsif c = 'staff' then
      ks := array_remove(ks, 'ts'); if cardinality(ks) = 0 then return null; end if;
      if act = 'changed' and o ->> 'active' is distinct from n ->> 'active' then act := case when n ->> 'active' = 'false' then 'left' else 'back' end; elsif act = 'changed' and ks = array['docs'] then act := 'papers'; elsif act = 'changed' and 'exit' = any (ks) then act := case when n -> 'exit' ->> 'how' is null then 'stays' when o -> 'exit' ->> 'how' is null then 'notice' else 'leaving' end; end if;
      perform private.note('staff', act, case act when 'left' then 'removed' when 'notice' then 'waiting' else 'done' end, new.id, st, r, jsonb_build_object('how', case when act in ('left', 'notice', 'leaving') then n -> 'exit' ->> 'how' end, 'need', case when act in ('left', 'notice', 'leaving') then n -> 'exit' -> 'need' end, 'served', case when act = 'left' then n -> 'exit' -> 'served' end, 'last', case when act in ('left', 'leaving') then n -> 'exit' ->> 'last' end, 'keys', case when act = 'changed' then to_jsonb(ks) end, 'was', case when act = 'changed' and 'shift' = any (ks) then o ->> 'shift' end, 'now', case when act = 'changed' and 'shift' = any (ks) then n ->> 'shift' end));
    elsif c = 'pay' then perform private.note('salary', act, 'done', new.id, null, r, jsonb_build_object('was', o -> 'amount', 'now', n -> 'amount', 'from', nullif(n ->> 'from', ''), 'keys', case when act = 'changed' then to_jsonb(array_remove(array_remove(ks, 'hist'), 'from')) end));
    elsif c = 'ids' then
      ks := (select coalesce(array_agg(y), '{}') from unnest(ks) y where y not in ('at', 'by', 'byName', 'checked'));
      update public.logs set status = 'checked' where ref = r and status = 'waiting';
      if n is not null and cardinality(ks) = 0 then if (n ->> 'checked')::boolean then perform private.note('bank', 'checked', 'checked', new.id, null, r, '{}'); end if;
      else perform private.note('bank', act, case when n is null then 'removed' when (n ->> 'checked')::boolean is false then 'waiting' else 'done' end, new.id, null, r, jsonb_build_object('keys', to_jsonb(ks))); end if;
    elsif c = 'final' then
      act := case when n is null then 'finalgone' when n ->> 'paid' is not null and o ->> 'paid' is null then 'finalpaid' when o is null then 'final' else 'finalchange' end;
      update public.logs set status = 'done' where ref = r and status = 'waiting';
      perform private.note('salary', act, case act when 'finalpaid' then 'paid' when 'finalgone' then 'removed' else 'waiting' end, new.id, null, r, jsonb_build_object('amount', x -> 'net', 'month', x ->> 'month'));
    elsif c = 'papers' then
      a := coalesce(o -> 'list', '[]'); b := coalesce(n -> 'list', '[]');
      if jsonb_array_length(b) > jsonb_array_length(a) then perform private.note('paper', 'added', 'done', new.id, st, r, jsonb_build_object('type', b -> -1 ->> 'k', 'file', b -> -1 ->> 'n'), private.by_file(b -> -1));
      elsif jsonb_array_length(b) < jsonb_array_length(a) then perform private.note('paper', 'removed', 'removed', new.id, st, r, '{}', private.by_file(nullif(current_setting('app.by', true), '')::jsonb)); end if;
    elsif c = 'managers' then if act <> 'changed' then perform private.note('manager', act, case act when 'removed' then 'removed' else 'done' end, new.id, null, r, '{}'); end if;
    elsif c = 'stores' then
      ks := array_remove(ks, 'ts'); if cardinality(ks) = 0 then return null; end if;
      if act = 'changed' and o ->> 'active' is distinct from n ->> 'active' then act := case when n ->> 'active' = 'false' then 'closed' else 'back' end; end if;
      perform private.note('store', act, 'done', null, new.id, r, jsonb_build_object('name', x ->> 'name', 'keys', case when act = 'changed' then to_jsonb(ks) end));
    elsif c = 'settings' then perform private.note('settings', 'changed', 'done', null, null, r, jsonb_build_object('keys', to_jsonb(ks)));
    elsif c = 'money' then perform private.note('money', act, 'done', null, new.id, r, jsonb_build_object('keys', to_jsonb(ks)));
    elsif c in ('costs', 'payouts', 'advances') then
      if c = 'payouts' and o ->> 'settled' is distinct from n ->> 'settled' and act = 'changed' then act := case when n ->> 'settled' = 'true' then 'settled' else 'reopened' end; end if;
      perform private.note(case c when 'costs' then 'cost' when 'payouts' then 'payout' else 'advance' end, act, case act when 'removed' then 'removed' else 'done' end, x ->> 'staffId', st, r, jsonb_build_object('amount', coalesce(x -> 'amount', x -> 'received'), 'name', coalesce(x ->> 'name', x ->> 'note'), 'type', x ->> 'kind', 'month', x ->> 'month', 'from', x ->> 'from', 'to', x ->> 'to'));
    elsif c in ('closed', 'wins') then
      st := split_part(new.id, '_', 1); k := split_part(new.id, '_', 2); x := jsonb_build_object(case c when 'closed' then 'month' else 'week' end, k);
      if act = 'changed' and (o - 'paid') is not distinct from (n - 'paid') then
        for t in select unnest(private.diff(o -> 'paid', n -> 'paid')) loop perform private.note(case c when 'closed' then 'salary' else 'prize' end, case when n -> 'paid' -> t is null then 'unpaid' else 'paid' end, case when n -> 'paid' -> t is null then 'waiting' else 'paid' end, t, st, null, x); end loop;
      else perform private.note(case c when 'closed' then 'salary' else 'prize' end, case when n is null then 'reopened' else case c when 'closed' then 'closed' else 'confirmed' end end, 'done', null, st, r, x || jsonb_build_object('n', jsonb_array_length(coalesce(n -> 'rows', '[]')), 'amount', case c when 'closed' then n -> 'totals' -> 'net' else (select to_jsonb(sum((e ->> 'amount')::numeric)) from jsonb_array_elements(coalesce(n -> 'rows', '[]')) e) end)); end if;
    elsif c = 'letters' then
      if n ->> 'sentAt' is not null and n ->> 'sentAt' is distinct from o ->> 'sentAt' then update public.logs set status = 'done' where ref = r and status = 'waiting'; act := 'sent'; elsif act = 'added' then act := 'made'; end if;
      perform private.note('letter', act, case act when 'sent' then 'waiting' when 'removed' then 'removed' else 'draft' end, new.id, null, r, '{}');
    elsif c in ('tasks', 'licences', 'warnings') then
      if c = 'tasks' and act = 'changed' and o ->> 'done' is distinct from n ->> 'done' then act := case when n ->> 'done' = 'true' then 'done' else 'reopened' end; end if;
      perform private.note(case c when 'tasks' then 'task' when 'licences' then 'licence' else 'warning' end, act, case act when 'removed' then 'removed' else 'done' end, x ->> 'staffId', st, r, jsonb_build_object('name', coalesce(x ->> 'title', x ->> 'name', x ->> 'type'), 'due', coalesce(x ->> 'due', x ->> 'expiry')));
    end if;
  exception when others then raise warning 'activity log: %', sqlerrm; end;   -- the log never stops a save
  return null;
end $$;

revoke execute on function private.support(text), private.follow_staff(), public.staff_start(uuid, text), public.paper_save(text, jsonb, boolean), private.help_side(uuid, jsonb), private.help_name(uuid, text), private.help_open(jsonb), private.help_put(uuid, text, text, jsonb, text), private.help_seen(text), private.help_mine(text, text, text),
  public.help_drop(uuid, text), public.help_open(jsonb), public.help_say(text, text, text), public.help_seen(text), public.help_photo(uuid, text, text, jsonb), public.help_who(uuid, text), private.note_docs() from public, anon, authenticated;
grant execute on function private.support(text), private.help_open(jsonb), private.help_seen(text), private.help_mine(text, text, text), public.help_open(jsonb), public.help_say(text, text, text), public.help_seen(text) to authenticated;
grant execute on function public.staff_start(uuid, text), public.paper_save(text, jsonb, boolean), public.help_drop(uuid, text), public.help_photo(uuid, text, text, jsonb), public.help_who(uuid, text) to service_role;
alter publication supabase_realtime add table public.help;
commit;
