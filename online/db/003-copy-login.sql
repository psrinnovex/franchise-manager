-- The owner copies each Staff ID and first password from the app and gives them by hand. No email is sent.
begin;
do $$ begin if exists (select 1 from private.mails) or exists (select 1 from private.resets) then raise exception 'The email tables are not empty. Nothing was changed.'; end if; end $$;
alter table public.members add column made_at timestamptz;
create or replace function private.follow_staff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.gone or new.data ->> 'active' = 'false' then delete from public.members where staff_id = new.id;
  else update public.members set store_id = new.data ->> 'storeId', team = new.data ->> 'team', shift = new.data ->> 'shift' where staff_id = new.id; end if;
  return new;
end $$;
create or replace function private.end_login(person text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.members where staff_id = person;
end $$;
drop function public.access_list();
drop function private.access_list();
create function private.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, made_at timestamptz) language sql stable security definer set search_path = '' as $$
  select m.staff_id, m.login_id, m.joined_at, case when m.must_change then m.temp_until end, m.made_at from public.members m where m.role = 'staff' and private.is_owner() $$;
create function public.access_list() returns table (staff_id text, login_id text, joined_at timestamptz, temp_until timestamptz, made_at timestamptz) language sql stable security invoker set search_path = '' as $$ select * from private.access_list() $$;
create or replace function public.staff_start(maker uuid, person text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members;
begin
  if not exists (select 1 from public.members where user_id = maker and role = 'owner') then return '{"error":"owner"}'; end if;
  if not exists (select 1 from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false') then return '{"error":"person"}'; end if;
  select * into m from public.members where staff_id = person;
  return jsonb_build_object('user_id', m.user_id, 'login_id', m.login_id);
end $$;
create or replace function public.staff_save(person text, u uuid, lid text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; prev uuid;
begin
  select data into p from public.docs where coll = 'staff' and id = person and not gone and coalesce(data ->> 'active', 'true') <> 'false';
  if p is null then return '{"error":"person"}'; end if;
  delete from public.members where staff_id = person returning user_id into prev;
  insert into public.members (user_id, role, staff_id, store_id, team, shift, joined_at, login_id, must_change, temp_until, made_at)
    values (u, 'staff', person, p ->> 'storeId', p ->> 'team', p ->> 'shift', null, lid, true, now() + interval '7 days', now());
  return jsonb_build_object('ok', true, 'old', case when prev is distinct from u then prev end);
end $$;
drop function public.staff_mail(text, text, text, boolean, text);
drop function public.staff_forgot(text, text);
drop function public.staff_reset(text);
drop table private.mails;
drop table private.resets;
revoke execute on function public.access_list(), private.access_list() from public, anon, authenticated;
grant execute on function public.access_list(), private.access_list() to authenticated;
commit;
