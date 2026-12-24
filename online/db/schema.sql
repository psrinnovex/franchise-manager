-- Franchise Manager, online version. Owners see everything. Each staff member can read only what is theirs.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Who may log in: an owner, or one staff member tied to one staff record.
create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  staff_id text unique,
  store_id text, team text, shift text,
  joined_at timestamptz not null default now(),
  check ((role = 'staff') = (staff_id is not null))
);
-- Owner-only records: salary, money, costs, warnings, letters, stores, reports, staff list.
create table public.docs (
  coll text not null check (coll ~ '^[a-z]{2,20}$'),
  id text not null check (id ~ '^[A-Za-z0-9_.~:@+-]{1,120}$'),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 400000),
  gone boolean not null default false,
  at timestamptz not null default now(),
  primary key (coll, id)
);
create index docs_at on public.docs (at);
create index docs_day on public.docs ((data ->> 'date')) where coll = 'days';
-- What the staff app reads: each person's own record, messages, store rules, and staff answers.
create table public.shared (
  coll text not null check (coll in ('feed', 'notices', 'policy', 'replies')),
  id text not null check (id ~ '^[A-Za-z0-9_.~:@+-]{1,120}$'),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  staff_id text generated always as (case coll when 'feed' then id when 'replies' then data ->> 'staffId' end) stored,
  gone boolean not null default false,
  at timestamptz not null default now(),
  primary key (coll, id)
);
create index shared_at on public.shared (at);
create index shared_staff on public.shared (staff_id, at);
-- One-time joining links. Only a hash is kept, so the link cannot be read back.
create table private.links (
  hash text primary key,
  role text not null check (role in ('owner', 'staff')),
  staff_id text, last4 text,
  tries int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index links_staff on private.links (staff_id, created_at desc);

-- Checks used by the rules below. They run with their own rights so the rules never loop.
create function private.is_owner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner') $$;
create function private.my_staff() returns text language sql stable security definer set search_path = '' as
$$ select staff_id from public.members where user_id = (select auth.uid()) and role = 'staff' $$;
create function private.for_me(target jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = (select auth.uid()) and m.role = 'staff'
    and coalesce(nullif(target ->> 'staffId', ''), m.staff_id) = m.staff_id
    and (coalesce(target ->> 'storeId', '') = '' or target ->> 'storeId' = m.store_id)
    and (coalesce(target ->> 'team', '') = '' or target ->> 'team' = m.team)
    and (coalesce(target ->> 'shift', '') = '' or target ->> 'shift' = m.shift)) $$;

alter table public.members enable row level security;
alter table public.docs enable row level security;
alter table public.shared enable row level security;
alter table private.links enable row level security;

create policy "see own login, owners see all" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_owner()));
create policy "owners read" on public.docs for select to authenticated using ((select private.is_owner()));
create policy "owners add" on public.docs for insert to authenticated with check ((select private.is_owner()));
create policy "owners change" on public.docs for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "owners read all, staff read their own" on public.shared for select to authenticated using (
  (select private.is_owner())
  or (coll in ('feed', 'replies') and staff_id = (select private.my_staff()))
  or (coll = 'policy' and (select private.my_staff()) is not null)
  or (coll = 'notices' and private.for_me(data -> 'to')));
-- Staff can only add answers in their own name. The owner can add records, but can never sign or agree for a person:
-- the one exception is noting that a paper letter was signed, which is marked as paper.
create policy "add" on public.shared for insert to authenticated with check (
  ((select private.is_owner()) and (coll <> 'replies' or (data ->> 'kind' = 'letter' and data -> 'data' ->> 'paper' = 'true')))
  or (coll = 'replies' and staff_id = (select private.my_staff()) and not gone
      and data ->> 'kind' in ('read', 'rules', 'letter', 'request', 'side')
      and not (data ? 'status') and not (data ? 'answer') and coalesce(data -> 'data' ->> 'paper', '') = ''
      and coalesce(data -> 'data' ->> 'paid', '') = '' and pg_column_size(data) < 16000));
create policy "owners change" on public.shared for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- Server time on every change. A staff answer keeps the server's time, so nobody can back-date a signature,
-- and an answer can only have the owner's decision added. Its other parts never change.
create function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  new.at := clock_timestamp();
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
create trigger stamp before insert or update on public.docs for each row execute function private.stamp();
create trigger stamp before insert or update on public.shared for each row execute function private.stamp();

-- When the owner moves someone to another store, team or shift, their login follows. When someone leaves, it stops at once.
create function private.follow_staff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.gone or new.data ->> 'active' = 'false' then
    delete from public.members where staff_id = new.id;
    update private.links set used_at = now() where staff_id = new.id and used_at is null;
  else
    update public.members set store_id = new.data ->> 'storeId', team = new.data ->> 'team', shift = new.data ->> 'shift' where staff_id = new.id;
  end if;
  return new;
end $$;
create trigger follow_staff after insert or update on public.docs for each row when (new.coll = 'staff') execute function private.follow_staff();

-- Changes only the parts sent, so two owners working together do not wipe each other's entries.
create function private.deep(a jsonb, b jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; r jsonb := coalesce(a, '{}');
begin
  for k, v in select * from jsonb_each(b) loop
    r := r || jsonb_build_object(k, case when jsonb_typeof(v) = 'object' and jsonb_typeof(r -> k) = 'object' then private.deep(r -> k, v) else v end);
  end loop;
  return r;
end $$;
grant execute on function private.deep(jsonb, jsonb) to authenticated;
create function public.merge_doc(c text, i text, part jsonb) returns setof public.docs language sql volatile security invoker set search_path = '' as $$
  insert into public.docs as d (coll, id, data) values (c, i, part)
  on conflict (coll, id) do update set data = private.deep(case when d.gone then '{}'::jsonb else d.data end, excluded.data), gone = false returning * $$;

-- The owner makes a joining link for one person. The old link and the old phone stop working only when the new one is used.
create function private.make_link(person text, h text) returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; x timestamptz := now() + interval '7 days'; d text;
begin
  if not private.is_owner() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if h !~ '^[0-9a-f]{64}$' then raise exception 'Bad link'; end if;
  select data into p from public.docs where coll = 'staff' and id = person and not gone;
  if p is null or p ->> 'active' = 'false' then raise exception 'Person not found'; end if;
  d := regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g');
  if length(d) < 10 then raise exception 'Add their mobile number first'; end if;
  update private.links set used_at = now() where staff_id = person and used_at is null;
  insert into private.links (hash, role, staff_id, last4, expires_at) values (h, 'staff', person, right(d, 4), x);
  return x;
end $$;
create function public.make_link(person text, h text) returns timestamptz language sql volatile security invoker set search_path = '' as $$ select private.make_link(person, h) $$;
create function private.access_list() returns table (staff_id text, joined_at timestamptz, link_until timestamptz) language sql stable security definer set search_path = '' as $$
  select coalesce(m.staff_id, l.staff_id), m.joined_at, l.expires_at from (select * from public.members where role = 'staff') m
  full join (select distinct on (staff_id) staff_id, expires_at from private.links where used_at is null and expires_at > now() and role = 'staff' order by staff_id, created_at desc) l using (staff_id)
  where private.is_owner() $$;
create function public.access_list() returns table (staff_id text, joined_at timestamptz, link_until timestamptz) language sql stable security invoker set search_path = '' as $$ select * from private.access_list() $$;
create function private.end_login(person text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.members where staff_id = person;
  update private.links set used_at = now() where staff_id = person and used_at is null;
end $$;
create function public.end_login(person text) returns void language sql volatile security invoker set search_path = '' as $$ select private.end_login(person) $$;

-- Used only by the join service, never by an app.
create function public.check_link(h text, digits text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare l private.links;
begin
  select * into l from private.links where hash = h for update;
  if l.hash is null or l.used_at is not null or l.expires_at < now() then return '{"error":"old"}'; end if;
  if l.tries >= 5 then return '{"error":"locked"}'; end if;
  if l.role = 'staff' and digits is null then return '{"role":"staff"}'; end if;
  if l.role = 'staff' and l.last4 is distinct from digits then
    update private.links set tries = tries + 1 where hash = h;
    return jsonb_build_object('error', case when l.tries >= 4 then 'locked' else 'digits' end);
  end if;
  return jsonb_build_object('role', l.role, 'ok', true);
end $$;
create function public.finish_link(h text, u uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare l private.links; p jsonb; old uuid;
begin
  update private.links set used_at = now() where hash = h and used_at is null and expires_at > now() returning * into l;
  if l.hash is null then return '{"error":"old"}'; end if;
  if l.role = 'owner' then insert into public.members (user_id, role) values (u, 'owner'); return '{"ok":true}'; end if;
  select data into p from public.docs where coll = 'staff' and id = l.staff_id and not gone and coalesce(data ->> 'active', 'true') <> 'false';
  if p is null then return '{"error":"old"}'; end if;
  delete from public.members where staff_id = l.staff_id returning user_id into old;
  insert into public.members (user_id, role, staff_id, store_id, team, shift) values (u, 'staff', l.staff_id, p ->> 'storeId', p ->> 'team', p ->> 'shift');
  return jsonb_build_object('ok', true, 'old', old);
end $$;

-- Nothing is open unless it is listed here.
revoke all on public.members, public.docs, public.shared from anon, authenticated, public;
grant select on public.members to authenticated;
grant select, insert, update on public.docs, public.shared to authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon;
revoke execute on function private.stamp(), private.follow_staff() from authenticated;
grant execute on function private.is_owner(), private.my_staff(), private.for_me(jsonb), private.deep(jsonb, jsonb), private.make_link(text, text), private.access_list(), private.end_login(text) to authenticated;
grant execute on function public.merge_doc(text, text, jsonb), public.make_link(text, text), public.access_list(), public.end_login(text) to authenticated;
grant execute on function public.check_link(text, text), public.finish_link(text, uuid) to service_role;
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

alter publication supabase_realtime add table public.docs, public.shared;
