-- Staff log in with a Staff ID and password that reach them by email. Joining links stay for owners only.
alter table public.members alter column joined_at drop not null;
alter table public.members add column login_id text unique check (login_id ~ '^FM[0-9]{6}$'), add column must_change boolean not null default false, add column temp_until timestamptz;
-- Every login email, so the owner can see what was sent and nobody can flood a person with mail.
create table private.mails (id bigint generated always as identity primary key, staff_id text not null, kind text not null check (kind in ('new', 'reset')), sent_to text, ok boolean not null, error text, at timestamptz not null default now());
create index mails_staff on private.mails (staff_id, at desc);
-- "Forgot password" links. Only a hash is kept. They work once, for an hour.
create table private.resets (hash text primary key check (hash ~ '^[0-9a-f]{64}$'), staff_id text not null, expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now());
create index resets_staff on private.resets (staff_id, created_at desc);
alter table private.mails enable row level security;
alter table private.resets enable row level security;

-- Nothing opens until the person has replaced the emailed password with their own.
create or replace function private.my_staff() returns text language sql stable security definer set search_path = '' as
$$ select staff_id from public.members where user_id = (select auth.uid()) and role = 'staff' and not must_change $$;
create or replace function private.for_me(target jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = (select auth.uid()) and m.role = 'staff' and not m.must_change
    and coalesce(nullif(target ->> 'staffId', ''), m.staff_id) = m.staff_id
    and (coalesce(target ->> 'storeId', '') = '' or target ->> 'storeId' = m.store_id)
    and (coalesce(target ->> 'team', '') = '' or target ->> 'team' = m.team)
    and (coalesce(target ->> 'shift', '') = '' or target ->> 'shift' = m.shift)) $$;
create or replace function private.follow_staff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.gone or new.data ->> 'active' = 'false' then
    delete from public.members where staff_id = new.id;
    update private.resets set used_at = now() where staff_id = new.id and used_at is null;
  else
    update public.members set store_id = new.data ->> 'storeId', team = new.data ->> 'team', shift = new.data ->> 'shift' where staff_id = new.id;
  end if;
  return new;
end $$;
create or replace function private.end_login(person text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.members where staff_id = person;
  update private.resets set used_at = now() where staff_id = person and used_at is null;
end $$;
drop function public.make_link(text, text);
drop function private.make_link(text, text);
update private.links set used_at = now() where role = 'staff' and used_at is null;
drop function public.access_list();
drop function private.access_list();
create function private.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, mailed_at timestamptz, mail_ok boolean, mail_error text, sent_to text) language sql stable security definer set search_path = '' as $$
  select coalesce(m.staff_id, l.staff_id), m.login_id, m.joined_at, case when m.must_change then m.temp_until end, l.at, l.ok, l.error, l.sent_to from (select * from public.members where role = 'staff') m
  full join (select distinct on (staff_id) * from private.mails order by staff_id, at desc) l using (staff_id) where private.is_owner() $$;
create function public.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, mailed_at timestamptz, mail_ok boolean, mail_error text, sent_to text) language sql stable security invoker set search_path = '' as $$ select * from private.access_list() $$;

-- Used only by the login service, never by an app.
create function public.staff_start(maker uuid, person text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; m public.members; e text;
begin
  if not exists (select 1 from public.members where user_id = maker and role = 'owner') then return '{"error":"owner"}'; end if;
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false';
  if p is null then return '{"error":"person"}'; end if;
  e := lower(trim(coalesce(p ->> 'email', '')));
  if e !~ '^[^@[:space:]<>",;]+@[^@[:space:]<>",;]+\.[a-z]{2,}$' then return '{"error":"email"}'; end if;
  if (select count(*) from private.mails where staff_id = person and ok and at > now() - interval '1 day') >= 5 then return '{"error":"many"}'; end if;
  select * into m from public.members where staff_id = person;
  return jsonb_build_object('name', p ->> 'name', 'email', e, 'store', (select data ->> 'name' from public.docs where coll = 'stores' and id = p ->> 'storeId'), 'user_id', m.user_id, 'login_id', m.login_id);
end $$;
create function public.staff_save(person text, u uuid, lid text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; prev uuid;
begin
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false';
  if p is null then return '{"error":"person"}'; end if;
  delete from public.members where staff_id = person returning user_id into prev;
  insert into public.members (user_id, role, staff_id, store_id, team, shift, joined_at, login_id, must_change, temp_until)
    values (u, 'staff', person, p ->> 'storeId', p ->> 'team', p ->> 'shift', null, lid, true, now() + interval '7 days');
  return jsonb_build_object('ok', true, 'old', case when prev is distinct from u then prev end);
end $$;
create function public.staff_mail(person text, what text, addr text, good boolean, why text) returns void language sql volatile security definer set search_path = '' as $$
  insert into private.mails (staff_id, kind, sent_to, ok, error) values (person, what, addr, good, why) $$;
create function public.staff_forgot(lid text, h text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; p jsonb;
begin
  select * into m from public.members where login_id = lid and role = 'staff';
  select data into p from public.docs where coll = 'staff' and id = m.staff_id and not gone;
  if p is null or coalesce(p ->> 'email', '') = '' then return null; end if;
  if (select count(*) from private.resets where staff_id = m.staff_id and created_at > now() - interval '1 day') >= 3
    or exists (select 1 from private.resets where staff_id = m.staff_id and created_at > now() - interval '5 minutes')
    or (select count(*) from private.resets where created_at > now() - interval '1 hour') >= 30 then return null; end if;
  insert into private.resets (hash, staff_id, expires_at) values (h, m.staff_id, now() + interval '1 hour');
  return jsonb_build_object('person', m.staff_id, 'name', p ->> 'name', 'email', lower(trim(p ->> 'email')), 'store', (select data ->> 'name' from public.docs where coll = 'stores' and id = p ->> 'storeId'), 'login_id', lid);
end $$;
create function public.staff_reset(h text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s text; m public.members;
begin
  update private.resets set used_at = now() where hash = h and used_at is null and expires_at > now() returning staff_id into s;
  select * into m from public.members where staff_id = s;
  if m.user_id is null then return '{"error":"old"}'; end if;
  update private.resets set used_at = now() where staff_id = s and used_at is null;
  return jsonb_build_object('user_id', m.user_id, 'login_id', m.login_id);
end $$;
create function public.staff_first(u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.must_change and m.temp_until > now() then jsonb_build_object('user_id', u, 'login_id', m.login_id) end from public.members m where m.user_id = u and m.role = 'staff'), '{"error":"old"}') $$;
create function public.staff_done(u uuid) returns void language sql volatile security definer set search_path = '' as $$
  update public.members set must_change = false, temp_until = null, joined_at = coalesce(joined_at, now()) where user_id = u and role = 'staff' $$;

revoke all on private.mails, private.resets from anon, authenticated, public;
revoke execute on function public.access_list(), public.staff_start(uuid, text), public.staff_save(text, uuid, text), public.staff_mail(text, text, text, boolean, text), public.staff_forgot(text, text), public.staff_reset(text), public.staff_first(uuid), public.staff_done(uuid), private.access_list() from public, anon, authenticated;
grant execute on function public.access_list(), private.access_list() to authenticated;
grant execute on function public.staff_start(uuid, text), public.staff_save(text, uuid, text), public.staff_mail(text, text, text, boolean, text), public.staff_forgot(text, text), public.staff_reset(text), public.staff_first(uuid), public.staff_done(uuid) to service_role;
