-- 015: a shift incharge can be on Zepto's payroll, and a store manager works in the Staff app.
-- Run after 014. Publish the services "alerts" and "join", and then the site. Nothing is deleted.
begin;

/* ---------- on whose payroll ----------
   staff.roll = 'zepto': Zepto pays the salary and we pay only the incentives. staff.rollFrom: the day of the last switch.
   It decides who gets a salary, so only the owners change it. A manager may say it once, for someone they add. */
create function private.keep_roll() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb := '{}';
begin
  if new.gone then return new; end if;
  if coalesce(new.data ->> 'roll', '') not in ('', 'zepto') or coalesce(new.data ->> 'rollFrom', '') !~ '^(\d{4}-\d\d-\d\d)?$' then raise exception 'Check who pays the salary' using errcode = '22023'; end if;
  if not exists (select 1 from public.members where user_id = auth.uid() and role = 'staff') then return new; end if;
  if tg_op = 'UPDATE' and not old.gone then o := old.data; else o := jsonb_build_object('roll', new.data -> 'roll'); end if;
  new.data := (new.data - 'roll' - 'rollFrom') || jsonb_strip_nulls(jsonb_build_object('roll', o -> 'roll', 'rollFrom', o -> 'rollFrom'));
  return new;
end $$;
create trigger keep_roll before insert or update on public.docs for each row when (new.coll = 'staff') execute function private.keep_roll();

/* ---------- a store manager has one app: the Staff app ----------
   Their alerts about the store keep their own list ('owner'), but they ring in the Staff app, where the store opens with a tap.
   {"m": 1} in what a tap opens says: open the store's side, not the person's own side. */
create function private.phone_app(who uuid, ap text) returns text language sql stable security definer set search_path = '' as $$
  select case when ap = 'owner' and exists (select 1 from public.members where user_id = who and role = 'staff') then 'staff' else ap end $$;
create or replace function private.alerts_go() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.push_out (alert, endpoint, app) select n.id, s.endpoint, s.app from added n join private.push_subs s on s.u = n.u and s.app = private.phone_app(n.u, n.app)
    left join private.alert_prefs p on p.u = n.u and p.app = n.app where not (n.cat = any (coalesce(p.off, '{}')));
  if found then perform private.push_call(); end if;
  return null;
end $$;
create or replace function private.alert_list(ap text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap); p private.alert_prefs;
begin
  if me is null then return null; end if; select * into p from private.alert_prefs where u = me and app = ap;
  return jsonb_build_object('fresh', (select count(*) from public.alerts where u = me and app = ap and read_at is null), 'off', to_jsonb(coalesce(p.off, '{}')), 'quiet', coalesce(p.quiet, ap = 'owner'), 'phones', (select count(*) from private.push_subs where u = me and app = private.phone_app(me, ap)),
    'rows', case when ap = 'owner' then coalesce((select jsonb_agg(jsonb_build_object('id', id, 'cat', cat, 'kind', kind, 'd', d, 'go', go, 'hot', urgent, 'at', at, 'read', read_at is not null) order by id desc) from (select * from public.alerts where u = me and app = ap order by id desc limit 150) x), '[]') end);
end $$;
create or replace function private.alert_test(ap text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap);
begin
  if me is null or not exists (select 1 from private.push_subs where u = me and app = private.phone_app(me, ap)) or (select count(*) from public.alerts where u = me and kind = 'test' and at > now() - interval '1 hour') >= 10 then return false; end if;
  delete from public.alerts where u = me and app = ap and kind = 'test' and at < now() - interval '1 hour';
  insert into public.alerts (u, app, cat, kind, read_at) values (me, ap, 'msg', 'test', now()); return true;
end $$;
create or replace function public.push_take(k text, n int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare hh int := extract(hour from now() at time zone 'Asia/Kolkata'); r jsonb;
begin
  if not exists (select 1 from private.push_conf where secret = k) then return '{"error":"key"}'; end if;
  with got as (update private.push_out set tries = tries + 1, due_at = now() + make_interval(mins => 2 * (3 ^ least(tries, 4))::int) where id in (select id from private.push_out where due_at <= now() and tries < 6 order by id limit least(n, 200) for update skip locked) returning *)
  select jsonb_agg(jsonb_build_object('id', g.id, 'to', jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth), 'lang', s.lang, 'app', g.app, 'a', a.id, 'cat', a.cat, 'kind', a.kind, 'd', a.d,
      'go', case when g.app = a.app then a.go else coalesce(a.go, '{"v": "alerts"}') || '{"m": 1}' end, 'hot', a.urgent, 'at', floor(extract(epoch from a.at) * 1000),
      'quiet', coalesce(p.quiet, a.app = 'owner') and (hh >= 22 or hh < 7) and not a.urgent and a.kind not in ('start', 'repdue', 'test'), 'n', (select count(*) from public.alerts z where z.u = a.u and z.app = a.app and z.read_at is null and z.at > now() - interval '7 days')) order by g.id)
    into r from got g join public.alerts a on a.id = g.alert join private.push_subs s on s.endpoint = g.endpoint and s.app = g.app left join private.alert_prefs p on p.u = a.u and p.app = a.app;
  return jsonb_build_object('ok', true, 'list', coalesce(r, '[]'));
end $$;

/* ---------- the activity log: what a manager does is done in the Staff app ---------- */
create or replace function private.note(kind text, act text, status text, about text, store text, ref text, d jsonb, by jsonb default null, via text default null) returns void language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; p jsonb; s jsonb; r text; n text; w text; u uuid := auth.uid();
begin
  if current_setting('app.quiet', true) = '1' then return; end if;
  if u is null and by ? 'uid' then u := (by ->> 'uid')::uuid; end if;
  if u is not null then select * into m from public.members where user_id = u; end if;
  if m.role = 'owner' then w := 'owner:' || m.user_id; r := 'owner'; select coalesce(email, 'Owner') into n from auth.users where id = m.user_id;
  else
    w := coalesce(m.staff_id, nullif(by ->> 'id', ''));
    if w is not null then select data into p from public.docs where coll = 'staff' and id = w; end if;
    n := coalesce(p ->> 'name', by ->> 'name'); r := case when w is null then 'app' when private.is_boss(w) and coalesce(via, '') <> 'staff' then 'manager' else coalesce(p ->> 'team', 'other') end;
  end if;
  if about is not null then select data into s from public.docs where coll = 'staff' and id = about; end if;
  insert into public.logs (app, kind, act, status, who, who_name, role, about, about_name, store_id, ref, d)
    values (case when r = 'manager' then 'staff' else coalesce(via, case when r in ('owner', 'app') then 'owner' else 'staff' end) end, kind, act, status, w, n, r, about, s ->> 'name', coalesce(nullif(store, ''), s ->> 'storeId', p ->> 'storeId'), ref, jsonb_strip_nulls(coalesce(d, '{}')));
end $$;
create or replace function private.seen(a text, what text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; w text;
begin
  select * into m from public.members where user_id = (select auth.uid()) and not must_change;
  if m.user_id is null or a not in ('owner', 'staff') or what not in ('in', 'open', 'out') then return; end if;
  w := case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end;
  if exists (select 1 from public.logs where who = w and (app = a or m.role = 'staff') and kind = 'login' and (act = what or (what = 'open' and act = 'in')) and at > now() - case what when 'open' then interval '30 minutes' else interval '10 seconds' end) then return; end if;
  if (select count(*) from public.logs where who = w and kind = 'login' and at > now() - interval '1 hour') >= 30 then return; end if;
  perform private.note('login', what, 'done', null, m.store_id, null, '{}', null, a);
end $$;

revoke execute on function private.keep_roll(), private.phone_app(uuid, text) from public, anon, authenticated;
commit;
