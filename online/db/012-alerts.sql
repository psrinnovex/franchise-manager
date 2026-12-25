-- Alerts on the phone, for owners, store managers and staff. No Firebase: the service sends them with the open Web Push standard.
-- 1. The database notices what happened and writes one line for each person who should know: public.alerts.
-- 2. For everyone whose phone has alerts on, it calls the service at once (pg_net). The service encrypts and sends.
-- 3. A clock (pg_cron) runs every 10 minutes for reminders: a shift that starts, a report or roster that is missing, licences, tasks, salary day.
-- An alert never holds a salary, a bank or PAN number. Nobody is told about something they did themself.
begin;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
end $$;

/* ---------- tables ---------- */
-- One line of settings: where the service is, the word that proves a call comes from this database, and the sending keys. The service makes the keys itself, once.
create table private.push_conf (one boolean primary key default true check (one), url text not null, secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), pub text, priv jsonb,
  hosts text not null default '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/');
insert into private.push_conf (url) values ('https://sqbuzoqezdxqefxnmmdh.supabase.co/functions/v1/alerts');
-- A phone that has alerts on. When a login is stopped or gets a new password, its phones go with it.
create table private.push_subs (endpoint text not null check (length(endpoint) between 20 and 1000), app text not null check (app in ('owner', 'staff')), u uuid not null references public.members (user_id) on delete cascade,
  p256dh text not null, auth text not null, lang smallint not null default 0, at timestamptz not null default now(), primary key (endpoint, app));
create index push_subs_u on private.push_subs (u, app);
create table private.alert_prefs (u uuid not null references public.members (user_id) on delete cascade, app text not null check (app in ('owner', 'staff')), off text[] not null default '{}', quiet boolean not null, primary key (u, app));
create table public.alerts (
  id bigint generated always as identity primary key, u uuid not null references public.members (user_id) on delete cascade, app text not null check (app in ('owner', 'staff')),
  cat text not null, kind text not null, d jsonb not null default '{}', go jsonb not null default '{}', urgent boolean not null default false, key text, at timestamptz not null default clock_timestamp(), read_at timestamptz);
create unique index alerts_once on public.alerts (u, app, key) where key is not null;
create index alerts_mine on public.alerts (u, app, id desc);
create index alerts_at on public.alerts (at);
-- What still has to reach a phone. A line goes when it was sent, when the phone is gone, or after 6 tries.
create table private.push_out (id bigint generated always as identity primary key, alert bigint not null references public.alerts (id) on delete cascade, endpoint text not null, app text not null, tries int not null default 0, due_at timestamptz not null default now(),
  foreign key (endpoint, app) references private.push_subs (endpoint, app) on delete cascade);
create index push_out_due on private.push_out (due_at);
create index push_out_alert on private.push_out (alert);
create index push_out_sub on private.push_out (endpoint, app);
alter table private.push_conf enable row level security; alter table private.push_subs enable row level security; alter table private.alert_prefs enable row level security; alter table private.push_out enable row level security; alter table public.alerts enable row level security;
revoke all on private.push_conf, private.push_subs, private.alert_prefs, private.push_out, public.alerts from anon, authenticated, public;
-- Nobody reads the tables directly. The functions below give a person only their own.

/* ---------- writing an alert ---------- */
create function private.push_call() returns void language plpgsql volatile security definer set search_path = '' as $$
declare c private.push_conf;
begin
  select * into c from private.push_conf; if c.url is null then return; end if;
  perform net.http_post(url := c.url, body := jsonb_build_object('do', 'push', 'k', c.secret), headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
exception when others then raise warning 'alerts: %', sqlerrm;   -- sending never stops a save. The clock tries again.
end $$;
create function private.alerts_go() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.push_out (alert, endpoint, app) select n.id, s.endpoint, s.app from added n join private.push_subs s on s.u = n.u and s.app = n.app
    left join private.alert_prefs p on p.u = n.u and p.app = n.app where not (n.cat = any (coalesce(p.off, '{}')));
  if found then perform private.push_call(); end if;
  return null;
end $$;
create trigger alerts_go after insert on public.alerts referencing new table as added for each statement execute function private.alerts_go();

create function private.owners_of(st text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.members where role = 'owner' and (stores is null or st = any (stores)) $$;
create function private.bosses_of(st text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.user_id), '{}') from public.members m join public.docs d on d.coll = 'managers' and d.id = m.staff_id and not d.gone where m.role = 'staff' and not m.must_change and m.store_id = st $$;
create function private.login_of(person text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.members where staff_id = person and role = 'staff' and not must_change $$;
create function private.alert(us uuid[], ap text, ct text, kd text, x jsonb, g jsonb, k text default null, hot boolean default false, but uuid default null) returns void language sql volatile security definer set search_path = '' as $$
  insert into public.alerts (u, app, cat, kind, d, go, key, urgent) select distinct w, ap, ct, kd, jsonb_strip_nulls(x), jsonb_strip_nulls(g), k, hot from unnest(us) w where w is distinct from but on conflict do nothing $$;
create function private.store_name(st text) returns text language sql stable security definer set search_path = '' as $$ select data ->> 'name' from public.docs where coll = 'stores' and id = st $$;

/* ---------- what happened: the activity log already knows who did what ---------- */
create function private.alert_log() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.logs := new; me uuid; o uuid[]; b uuid[]; p uuid[]; st text := new.store_id; sn text; w jsonb; day text := to_char(new.at at time zone 'Asia/Kolkata', 'YYYYMMDD');
begin
  begin
    if l.status = 'draft' or l.kind in ('login', 'settings', 'store', 'money', 'cost', 'payout', 'proof', 'checklist', 'support', 'help', 'biz', 'bill', 'invoice') then return null; end if;
    me := case when l.who like 'owner:%' then substr(l.who, 7)::uuid else (select user_id from public.members where staff_id = l.who) end;
    p := case when l.about is null then '{}'::uuid[] else private.login_of(l.about) end; sn := private.store_name(st);

    -- owners and managers
    if l.kind = 'request' and l.act = 'asked' then
      perform private.alert(private.owners_of(st), 'owner', 'ask', 'req', jsonb_build_object('n', l.about_name, 'st', sn, 't', l.d ->> 'type', 'from', l.d ->> 'from', 'to', l.d ->> 'to'), jsonb_build_object('v', 'requests', 'store', st), l.ref, false, me);
    elsif l.kind = 'report' and l.act in ('sent', 'changed') and l.status = 'waiting' then
      perform private.alert(private.owners_of(st) || private.bosses_of(st), 'owner', 'rep', case l.act when 'sent' then 'rep' else 'repchg' end, jsonb_build_object('s', l.d ->> 'shift', 'date', l.d ->> 'date', 'o', l.d -> 'orders', 'n', l.who_name, 'st', sn), jsonb_build_object('v', 'day', 'store', st, 'date', l.d ->> 'date', 'shift', l.d ->> 'shift'), null, false, me);
    elsif l.kind = 'letter' and l.act = 'accepted' then
      perform private.alert(private.owners_of(st), 'owner', 'ppl', 'letok', jsonb_build_object('n', l.about_name, 'st', sn), jsonb_build_object('v', 'person', 'person', l.about), null, false, me);
    elsif l.kind = 'bank' and l.status = 'waiting' then
      perform private.alert(private.owners_of(st), 'owner', 'ppl', 'bank', jsonb_build_object('n', l.about_name, 'by', l.who_name, 'st', sn), jsonb_build_object('v', 'person', 'person', l.about), null, true, me);
    elsif l.kind = 'staff' and l.role = 'manager' and l.act in ('added', 'left', 'notice') then
      -- Twenty people added one after another are one alert.
      perform private.alert(private.owners_of(st), 'owner', 'ppl', 'st' || l.act, jsonb_build_object('n', l.about_name, 'by', l.who_name, 'st', sn), case l.act when 'added' then jsonb_build_object('v', 'staff', 'store', st) else jsonb_build_object('v', 'person', 'person', l.about) end, 'st' || l.act || '/' || case l.act when 'added' then st || '/' || to_char(l.at at time zone 'Asia/Kolkata', 'YYYYMMDDHH24') else l.about || '/' || day end, false, me);
    elsif l.kind = 'roster' and l.act = 'saved' then
      perform private.alert(private.owners_of(st) || private.bosses_of(st), 'owner', 'ros', 'rosin', jsonb_build_object('n', l.who_name, 'st', sn, 'w', l.d ->> 'week'), jsonb_build_object('v', 'roster', 'store', st, 'week', l.d ->> 'week'), 'rosin/' || st || '/' || (l.d ->> 'week') || '/' || day, false, me);
    elsif l.kind = 'attend' and l.act = 'uploaded' then
      perform private.alert(private.owners_of(st), 'owner', 'ros', 'attin', jsonb_build_object('n', l.who_name, 'st', sn), jsonb_build_object('v', 'staff', 'tab', 'attend', 'store', st), 'attin/' || st || '/' || day, false, me);
    end if;

    -- the person it is about
    if cardinality(p) > 0 then
      if l.kind = 'request' and l.act in ('approved', 'refused') then perform private.alert(p, 'staff', 'msg', case l.act when 'approved' then 'reqyes' else 'reqno' end, jsonb_build_object('t', l.d ->> 'type', 'from', l.d ->> 'from', 'to', l.d ->> 'to'), '{"v": "ask"}', null, false, me);
      elsif l.kind = 'letter' and l.act = 'sent' then perform private.alert(p, 'staff', 'msg', 'letter', '{}', '{"v": "letter"}', null, false, me);
      elsif l.kind = 'warning' and l.act = 'added' then perform private.alert(p, 'staff', 'msg', 'warn', '{}', '{"v": "warns"}', null, true, me);
      elsif l.kind = 'bank' then perform private.alert(p, 'staff', 'msg', 'ids', '{}', '{"v": "ids"}', null, false, me);
      elsif l.kind = 'salary' and l.act in ('given', 'paid') then perform private.alert(p, 'staff', 'pay', 'paid', jsonb_build_object('m', l.d ->> 'month'), '{"v": "pay"}', 'paid/' || coalesce(l.d ->> 'month', '') || '/' || day, false, me);
      elsif l.kind = 'prize' and l.act = 'paid' then perform private.alert(p, 'staff', 'pay', 'prize', '{}', '{"v": "score"}', 'prize/' || coalesce(l.d ->> 'week', ''), false, me);
      elsif l.kind = 'report' and l.act = 'checked' then perform private.alert(p, 'staff', 'job', 'repok', jsonb_build_object('s', l.d ->> 'shift', 'date', l.d ->> 'date'), jsonb_build_object('v', 'report', 'date', l.d ->> 'date', 'shift', l.d ->> 'shift'), null, false, me);
      elsif l.kind = 'staff' and l.act = 'changed' and l.d ->> 'now' is not null and l.d ->> 'was' is distinct from l.d ->> 'now' then perform private.alert(p, 'staff', 'ros', 'shift', jsonb_build_object('s', l.d ->> 'now'), '{"v": "roster"}', null, false, me);
      end if;
    end if;

    -- many people at once
    if l.kind = 'rules' and l.act = 'sent' then
      perform private.alert((select array_agg(user_id) from public.members where role = 'staff' and not must_change), 'staff', 'msg', 'rules', '{}', '{"v": "rules"}', null, false, me);
    elsif l.kind = 'salary' and l.act = 'closed' then
      select data into w from public.docs where coll || '/' || id = l.ref and coll = 'closed' and not gone;
      perform private.alert((select array_agg(m.user_id) from public.members m where m.role = 'staff' and not m.must_change and m.staff_id in (select r ->> 'id' from jsonb_array_elements(coalesce(w -> 'rows', '[]')) r)), 'staff', 'pay', 'slip', jsonb_build_object('m', l.d ->> 'month'), '{"v": "pay"}', 'slip/' || (l.d ->> 'month'), false, me);
    end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;   -- an alert never stops a save
  return null;
end $$;
create trigger alert_log after insert on public.logs for each row execute function private.alert_log();

-- A message to staff. The database knows who may read it, and tells exactly them.
create function private.alert_notice() returns trigger language plpgsql security definer set search_path = '' as $$
declare t jsonb := coalesce(new.data -> 'to', '{}'); us uuid[];
begin
  begin
    select array_agg(m.user_id) into us from public.members m where m.role = 'staff' and not m.must_change and coalesce(nullif(t ->> 'staffId', ''), m.staff_id) = m.staff_id
      and (coalesce(t ->> 'storeId', '') = '' or t ->> 'storeId' = m.store_id) and (coalesce(t ->> 'team', '') = '' or t ->> 'team' = m.team) and (coalesce(t ->> 'shift', '') = '' or t ->> 'shift' = m.shift);
    perform private.alert(us, 'staff', case when new.data ->> 'art' = 'trophy' then 'pay' else 'msg' end, 'note', jsonb_build_object('t', left(new.data ->> 'title', 90), 'b', left(new.data ->> 'body', 200)), jsonb_build_object('v', 'note', 'id', new.id), 'note/' || new.id, coalesce(new.data ->> 'urgent', '') = 'true',
      (select user_id from public.members where staff_id = new.data -> 'by' ->> 'id'));
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return null;
end $$;
create trigger alert_notice after insert on public.shared for each row when (new.coll = 'notices' and not new.gone) execute function private.alert_notice();

-- New shifts in a roster: only the people whose own days changed.
create function private.alert_roster() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb := '{}'; us uuid[]; wk text := new.data ->> 'week';
begin
  begin
    if new.gone or wk is null or wk::date + 6 < (now() at time zone 'Asia/Kolkata')::date then return null; end if;
    if tg_op = 'UPDATE' and not old.gone then o := coalesce(old.data -> 't', '{}'); end if;
    select array_agg(m.user_id) into us from jsonb_each(coalesce(new.data -> 't', '{}')) e join public.members m on m.staff_id = e.key and m.role = 'staff' and not m.must_change where o -> e.key is distinct from e.value;
    if us is not null then perform private.alert(us, 'staff', 'ros', 'ros', jsonb_build_object('w', wk), '{"v": "roster"}', null, false, (select user_id from public.members where staff_id = new.data -> 'by' ->> 'id')); end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return null;
end $$;
create trigger alert_roster after insert or update on public.docs for each row when (new.coll = 'rosters') execute function private.alert_roster();

-- The help desk: a question goes to the owners and the manager, an answer to the person. A private one is never quoted.
create function private.alert_help() returns trigger language plpgsql security definer set search_path = '' as $$
declare d jsonb := new.data; tk text := case new.coll when 'tickets' then new.id else new.data ->> 't' end; sd text; u uuid; pv boolean := coalesce(new.data ->> 'priv', '') = 'true'; ask boolean := new.data ->> 'kind' = 'ask'; x jsonb; hot uuid[];
begin
  begin
    sd := case new.coll when 'tickets' then d -> 'by' ->> 'side' else d ->> 'side' end; u := (case new.coll when 'tickets' then d -> 'by' ->> 'u' else d ->> 'u' end)::uuid;
    x := jsonb_build_object('n', case new.coll when 'tickets' then d -> 'by' ->> 'name' else d ->> 'name' end, 'side', sd, 'x', case when not pv then left(d ->> 'text', 160) end, 'pic', case when d -> 'file' is not null then true end, 'st', private.store_name(d ->> 'storeId'));
    if new.coll = 'chats' and d ->> 'state' is not null then
      if d ->> 'state' = 'done' and ask and sd <> 's' then perform private.alert(private.login_of(d ->> 'staffId'), 'staff', 'help', 'hdone', x - 'x', jsonb_build_object('v', 'ticket', 'id', tk), null, false, u); end if;
      return null;
    end if;
    if sd = 's' or new.coll = 'tickets' then
      perform private.alert(private.owners_of(d ->> 'storeId') || case when pv then '{}'::uuid[] else private.bosses_of(d ->> 'storeId') end, 'owner', 'ask', case when new.coll = 'chats' then 'hmsg' when ask then 'hask' else 'hissue' end, x, jsonb_build_object('v', 'ticket', 'id', tk), null, false, u);
    elsif ask then
      perform private.alert(private.login_of(d ->> 'staffId'), 'staff', 'help', 'hans', x, jsonb_build_object('v', 'ticket', 'id', tk), null, false, u);
    end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return null;
end $$;
create trigger alert_help after insert on public.help for each row when (not new.gone) execute function private.alert_help();

/* ---------- the clock ---------- */
-- The shifts of a store with their real start and end on one day. A store that set none has the three usual ones.
create function private.shifts_on(s jsonb, dd date) returns table (name text, a timestamp, z timestamp) language sql stable set search_path = '' as $$
  select x ->> 'name', dd + (x ->> 'start')::time, dd + (x ->> 'end')::time + case when (x ->> 'end')::time <= (x ->> 'start')::time then interval '1 day' else interval '0' end
  from jsonb_array_elements(case when jsonb_typeof(s -> 'shifts') = 'array' and jsonb_array_length(s -> 'shifts') > 0 then s -> 'shifts' else '[{"name":"Morning","start":"06:00","end":"15:00"},{"name":"Evening","start":"14:00","end":"23:00"},{"name":"Night","start":"22:00","end":"07:00"}]' end) x
  where x ->> 'start' ~ '^\d\d?:\d\d$' and x ->> 'end' ~ '^\d\d?:\d\d$' $$;
-- The shift one person works on a day, or null for a day off. The roster comes first, then the usual shift and the usual weekly off. Same rule as shiftOn in core.js.
create function private.shift_of(person text, dd date) returns text language sql stable security definer set search_path = '' as $$
  select case when v = 'O' or mk in ('L', 'A', 'O') or lv then null when v is not null then v when coalesce(s ->> 'off', '') = extract(dow from dd)::int::text then null else nullif(s ->> 'shift', '') end
  from (select d.data s, r.data -> 'p' -> person ->> dd::text v, r.data -> 'm' -> person -> dd::text ->> 'a' mk,
      exists (select 1 from public.shared q where q.coll = 'replies' and q.staff_id = person and not q.gone and q.data ->> 'kind' = 'request' and q.data ->> 'status' = 'yes' and q.data -> 'data' ->> 'type' = 'leave' and dd::text between q.data -> 'data' ->> 'from' and coalesce(nullif(q.data -> 'data' ->> 'to', ''), q.data -> 'data' ->> 'from')) lv
    from public.docs d left join public.docs r on r.coll = 'rosters' and not r.gone and r.id = (d.data ->> 'storeId') || '_' || (dd - (extract(isodow from dd)::int - 1))::text
    where d.coll = 'staff' and d.id = person and not d.gone and coalesce(d.data ->> 'active', 'true') <> 'false') x $$;
create function private.rule_on(cfg jsonb, k text) returns boolean language sql immutable set search_path = '' as $$ select coalesce(cfg -> 'rules' -> k ->> 'on', 'true') <> 'false' $$;

create function private.remind(n timestamp default (now() at time zone 'Asia/Kolkata')) returns void language plpgsql volatile security definer set search_path = '' as $$
declare cfg jsonb := coalesce((select data from public.docs where coll = 'settings' and id = 'app' and not gone), '{}'); t date := n::date; hh numeric := extract(hour from n) + extract(minute from n) / 60; s record; x record; m record; late numeric; wk date := t - (extract(isodow from t)::int - 1); pd int; due date; mon text; o record; cr int; cp int; ch int; lead uuid[];
begin
  late := coalesce(nullif(cfg -> 'rules' -> 'report' ->> 'v', '')::numeric, 3);
  for s in select id, data d, data ->> 'name' nm from public.docs where coll = 'stores' and not gone and coalesce(data ->> 'active', 'true') <> 'false' loop
    begin
      -- A shift report that did not come. The incharge is asked half an hour after the shift, the manager and the owners later. Only for a store that sends reports.
      if private.rule_on(cfg, 'report') and exists (select 1 from public.docs q, jsonb_each(q.data -> 'shifts') e where q.coll = 'days' and not q.gone and q.data ->> 'storeId' = s.id and q.data ->> 'date' >= (t - 14)::text and jsonb_typeof(q.data -> 'shifts') = 'object' and coalesce(e.value ->> 'done', '0') not in ('0', '')) then
        for x in select h.*, dd::date dd from generate_series(t - 1, t, interval '1 day') dd, private.shifts_on(s.d, dd::date) h where h.z + interval '30 minutes' <= n and h.z + interval '24 hours' > n and (coalesce(s.d ->> 'since', '') = '' or dd::date >= (s.d ->> 'since')::date)
            and not exists (select 1 from public.docs q where q.coll = 'days' and q.id = s.id || '_' || dd::date::text and not q.gone and coalesce(q.data -> 'shifts' -> h.name ->> 'done', '0') not in ('0', '')) loop
          if n < x.z + interval '8 hours' then
            select array_agg(q.user_id) into lead from public.members q where q.role = 'staff' and not q.must_change and q.store_id = s.id and q.team = 'si' and private.shift_of(q.staff_id, x.dd) = x.name;
            perform private.alert(lead, 'staff', 'job', 'repdue', jsonb_build_object('s', x.name, 'date', x.dd), jsonb_build_object('v', 'report', 'date', x.dd, 'shift', x.name), 'repdue/' || s.id || '/' || x.dd || '/' || x.name);
          end if;
          if n >= x.z + make_interval(mins => greatest(60, (late * 60)::int)) then
            perform private.alert(private.owners_of(s.id) || private.bosses_of(s.id), 'owner', 'rep', 'replate', jsonb_build_object('s', x.name, 'date', x.dd, 'st', s.nm), jsonb_build_object('v', 'report', 'store', s.id, 'date', x.dd, 'shift', x.name), 'replate/' || s.id || '/' || x.dd || '/' || x.name);
          end if;
        end loop;
      end if;
      -- One hour before a shift, for people who have alerts on.
      for m in select q.user_id, h.name, h.a, dd::date dd from public.members q join (select distinct u from private.push_subs where app = 'staff') p on p.u = q.user_id, generate_series(t, t + 1, interval '1 day') dd, private.shifts_on(s.d, dd::date) h
          where q.role = 'staff' and q.store_id = s.id and h.a - interval '1 hour' <= n and h.a - interval '15 minutes' > n and private.shift_of(q.staff_id, dd::date) = h.name loop
        perform private.alert(array[m.user_id], 'staff', 'ros', 'start', jsonb_build_object('s', m.name, 'at', to_char(m.a, 'HH24:MI')), '{"v": "roster"}', 'start/' || m.dd || '/' || m.name);
      end loop;
      -- From Friday the roster of the next week should be there: asked at 11 in the morning, and on Sunday evening the owners hear it too.
      if private.rule_on(cfg, 'roster') and extract(isodow from t) >= 5 and hh >= 11 and hh < 21 and exists (select 1 from public.docs where coll = 'rosters' and not gone and data ->> 'storeId' = s.id)
          and not exists (select 1 from public.docs q, jsonb_each(coalesce(q.data -> 'p', '{}')) e, jsonb_each_text(e.value) f where q.coll = 'rosters' and q.id = s.id || '_' || (wk + 7)::text and not q.gone and f.value <> 'O') then
        perform private.alert((select array_agg(user_id) from public.members where role = 'staff' and not must_change and store_id = s.id and team = 'si'), 'staff', 'job', 'rosdue', jsonb_build_object('w', wk + 7), '{"v": "roster", "tab": "team"}', 'rosdue/' || (wk + 7) || '/' || t);
        perform private.alert(private.bosses_of(s.id) || case when extract(isodow from t) = 7 and hh >= 17 then private.owners_of(s.id) else '{}'::uuid[] end, 'owner', 'ros', 'rosmiss', jsonb_build_object('w', wk + 7, 'st', s.nm), jsonb_build_object('v', 'roster', 'store', s.id, 'week', wk + 7), 'rosmiss/' || s.id || '/' || (wk + 7) || '/' || t);
      end if;
      -- Licences and contracts, in the morning of the days that matter.
      if private.rule_on(cfg, 'licence') and hh >= 9 and hh < 21 then
        for x in select id, data ->> 'name' nm, (data ->> 'expiry')::date - t days from public.docs where coll = 'licences' and not gone and data ->> 'storeId' = s.id and data ->> 'expiry' ~ '^\d{4}-\d\d-\d\d$' and (data ->> 'expiry')::date - t in (60, 30, 15, 7, 3, 1, 0, -1) loop
          perform private.alert(private.owners_of(s.id), 'owner', 'due', 'lic', jsonb_build_object('t', x.nm, 'days', x.days, 'st', s.nm), jsonb_build_object('v', 'licences', 'store', s.id), 'lic/' || x.id || '/' || (t + x.days) || '/' || x.days, x.days <= 7);
        end loop;
      end if;
    exception when others then raise warning 'reminders of %: %', s.id, sqlerrm; end;
  end loop;

  if hh >= 9 and hh < 21 then begin
    if private.rule_on(cfg, 'tasks') then
      for x in select id, data d from public.docs where coll = 'tasks' and not gone and coalesce(data ->> 'done', 'false') <> 'true' and data ->> 'due' = t::text loop
        perform private.alert(case when coalesce(x.d ->> 'storeId', '') = '' then (select array_agg(user_id) from public.members where role = 'owner') else private.owners_of(x.d ->> 'storeId') end, 'owner', 'due', 'task', jsonb_build_object('t', left(x.d ->> 'title', 90), 'st', private.store_name(x.d ->> 'storeId')), '{"v": "tasks"}', 'task/' || x.id || '/' || t);
      end loop;
    end if;
    -- The day before salary day, and the day itself.
    pd := least(greatest(coalesce(nullif(cfg ->> 'payDay', '')::int, 6), 1), 28);
    if private.rule_on(cfg, 'payday') and exists (select 1 from public.docs where coll = 'staff' and not gone and coalesce(data ->> 'active', 'true') <> 'false') then
      foreach due in array array[t, t + 1] loop if extract(day from due) = pd then mon := to_char(due - interval '1 month', 'YYYY-MM');
        perform private.alert((select array_agg(user_id) from public.members where role = 'owner'), 'owner', 'due', 'salday', jsonb_build_object('m', mon, 'days', due - t, 'date', due), jsonb_build_object('v', 'money', 'tab', 'salary', 'month', mon), 'salday/' || due || '/' || (due - t)); end if; end loop;
    end if;
    -- One line in the morning with what is waiting, only when something is.
    if hh < 12 then for o in select user_id, stores from public.members where role = 'owner' loop
      select count(*) filter (where kind = 'request' and act = 'asked'), count(*) filter (where kind = 'report'), count(distinct ref) filter (where kind = 'help') into cr, cp, ch from public.logs l where l.status = 'waiting' and l.kind in ('request', 'report', 'help') and l.day >= t - 31 and l.day < t and (o.stores is null or l.store_id = any (o.stores));
      if cr + cp + ch > 0 then perform private.alert(array[o.user_id], 'owner', 'due', 'morning', jsonb_build_object('r', cr, 'p', cp, 'h', ch), '{"v": "today"}', 'morning/' || t); end if;
    end loop; end if;
  exception when others then raise warning 'reminders: %', sqlerrm; end; end if;

  -- Anything that did not reach a phone is tried again. Old lines go, so the free database stays small.
  delete from private.push_out p using public.alerts a where a.id = p.alert and (p.tries >= 6 or a.at < now() - interval '1 day');
  if exists (select 1 from private.push_out where due_at <= now()) then perform private.push_call(); end if;
  if hh < 1 then delete from public.alerts where at < now() - interval '60 days'; end if;
end $$;
do $$ begin if to_regnamespace('cron') is not null then perform cron.schedule('alerts', '*/10 * * * *', 'select private.remind()'); end if; end $$;

/* ---------- what an app may ask ---------- */
-- The app someone may have alerts in: owners and managers in Store Owner, staff in Store Staff.
create function private.alert_app(ap text) returns uuid language sql stable security definer set search_path = '' as $$
  select user_id from public.members m where m.user_id = (select auth.uid()) and not m.must_change and case ap when 'owner' then m.role = 'owner' or private.is_boss(m.staff_id) when 'staff' then m.role = 'staff' else false end $$;
create function private.push_on(ap text, q jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap); e text := q ->> 'endpoint';
begin
  if me is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  if e is null or length(e) > 1000 or e !~ (select hosts from private.push_conf) or coalesce(q ->> 'p256dh', '') !~ '^[A-Za-z0-9_-]{86,88}$' or coalesce(q ->> 'auth', '') !~ '^[A-Za-z0-9_-]{21,24}$' then raise exception 'Check the phone' using errcode = '22023'; end if;
  insert into private.push_subs (endpoint, app, u, p256dh, auth, lang) values (e, ap, me, q ->> 'p256dh', q ->> 'auth', case when q ->> 'lang' ~ '^[0-3]$' then (q ->> 'lang')::int else 0 end)
    on conflict (endpoint, app) do update set u = excluded.u, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, at = now();
  delete from private.push_subs where u = me and app = ap and endpoint in (select endpoint from private.push_subs where u = me and app = ap order by at desc offset 5);
  return true;
end $$;
create function private.push_off(ap text, e text) returns void language sql volatile security definer set search_path = '' as $$ delete from private.push_subs where u = (select auth.uid()) and app = ap and endpoint = e $$;
create function private.alert_list(ap text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap); p private.alert_prefs;
begin
  if me is null then return null; end if; select * into p from private.alert_prefs where u = me and app = ap;
  return jsonb_build_object('fresh', (select count(*) from public.alerts where u = me and app = ap and read_at is null), 'off', to_jsonb(coalesce(p.off, '{}')), 'quiet', coalesce(p.quiet, ap = 'owner'), 'phones', (select count(*) from private.push_subs where u = me and app = ap),
    'rows', case when ap = 'owner' then coalesce((select jsonb_agg(jsonb_build_object('id', id, 'cat', cat, 'kind', kind, 'd', d, 'go', go, 'hot', urgent, 'at', at, 'read', read_at is not null) order by id desc) from (select * from public.alerts where u = me and app = ap order by id desc limit 150) x), '[]') end);
end $$;
create function private.alert_read(ap text, upto bigint, one bigint) returns void language sql volatile security definer set search_path = '' as $$
  update public.alerts set read_at = now() where u = (select auth.uid()) and app = ap and read_at is null and case when one is not null then id = one else id <= upto end $$;
create function private.alert_set(ap text, o text[], q boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap);
begin
  if me is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into private.alert_prefs (u, app, off, quiet) values (me, ap, coalesce((select array_agg(distinct x) from unnest(o) x where x in ('ask', 'rep', 'due', 'ppl', 'ros', 'pay', 'job', 'help')), '{}'), coalesce(q, false)) on conflict (u, app) do update set off = excluded.off, quiet = excluded.quiet;
end $$;
create function private.alert_test(ap text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := private.alert_app(ap);
begin
  if me is null or not exists (select 1 from private.push_subs where u = me and app = ap) or (select count(*) from public.alerts where u = me and kind = 'test' and at > now() - interval '1 hour') >= 10 then return false; end if;
  delete from public.alerts where u = me and app = ap and kind = 'test' and at < now() - interval '1 hour';
  insert into public.alerts (u, app, cat, kind, read_at) values (me, ap, 'msg', 'test', now()); return true;
end $$;
create function public.push_on(ap text, q jsonb) returns boolean language sql volatile security invoker set search_path = '' as $$ select private.push_on(ap, q) $$;
create function public.push_off(ap text, e text) returns void language sql volatile security invoker set search_path = '' as $$ select private.push_off(ap, e) $$;
create function public.alert_list(ap text) returns jsonb language sql stable security invoker set search_path = '' as $$ select private.alert_list(ap) $$;
create function public.alert_read(ap text, upto bigint, one bigint default null) returns void language sql volatile security invoker set search_path = '' as $$ select private.alert_read(ap, upto, one) $$;
create function public.alert_set(ap text, o text[], q boolean) returns void language sql volatile security invoker set search_path = '' as $$ select private.alert_set(ap, o, q) $$;
create function public.alert_test(ap text) returns boolean language sql volatile security invoker set search_path = '' as $$ select private.alert_test(ap) $$;

/* ---------- used only by the service ---------- */
-- The sending keys. The first pair that is offered is kept for good, because every phone is tied to it.
create function public.push_keys(p text, v jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if p is not null then update private.push_conf set pub = p, priv = v where pub is null; end if;
  return (select jsonb_build_object('pub', pub, 'priv', priv) from private.push_conf);
end $$;
create function public.push_take(k text, n int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare hh int := extract(hour from now() at time zone 'Asia/Kolkata'); r jsonb;
begin
  if not exists (select 1 from private.push_conf where secret = k) then return '{"error":"key"}'; end if;
  with got as (update private.push_out set tries = tries + 1, due_at = now() + make_interval(mins => 2 * (3 ^ least(tries, 4))::int) where id in (select id from private.push_out where due_at <= now() and tries < 6 order by id limit least(n, 200) for update skip locked) returning *)
  select jsonb_agg(jsonb_build_object('id', g.id, 'to', jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth), 'lang', s.lang, 'app', a.app, 'a', a.id, 'cat', a.cat, 'kind', a.kind, 'd', a.d, 'go', a.go, 'hot', a.urgent, 'at', floor(extract(epoch from a.at) * 1000),
      'quiet', coalesce(p.quiet, a.app = 'owner') and (hh >= 22 or hh < 7) and not a.urgent and a.kind not in ('start', 'repdue', 'test'), 'n', (select count(*) from public.alerts z where z.u = a.u and z.app = a.app and z.read_at is null and z.at > now() - interval '7 days')) order by g.id)
    into r from got g join public.alerts a on a.id = g.alert join private.push_subs s on s.endpoint = g.endpoint and s.app = g.app left join private.alert_prefs p on p.u = a.u and p.app = a.app;
  return jsonb_build_object('ok', true, 'list', coalesce(r, '[]'));
end $$;
create function public.push_done(k text, sent bigint[], dead text[]) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.push_conf where secret = k) then return '{"error":"key"}'; end if;
  delete from private.push_out where id = any (sent); delete from private.push_subs where endpoint = any (dead); return '{"ok":true}';
end $$;

revoke execute on function private.push_call(), private.alerts_go(), private.owners_of(text), private.bosses_of(text), private.login_of(text), private.alert(uuid[], text, text, text, jsonb, jsonb, text, boolean, uuid), private.store_name(text), private.alert_log(), private.alert_notice(), private.alert_roster(), private.alert_help(),
  private.shifts_on(jsonb, date), private.shift_of(text, date), private.rule_on(jsonb, text), private.remind(timestamp), private.alert_app(text), private.push_on(text, jsonb), private.push_off(text, text), private.alert_list(text), private.alert_read(text, bigint, bigint), private.alert_set(text, text[], boolean), private.alert_test(text),
  public.push_on(text, jsonb), public.push_off(text, text), public.alert_list(text), public.alert_read(text, bigint, bigint), public.alert_set(text, text[], boolean), public.alert_test(text), public.push_keys(text, jsonb), public.push_take(text, int), public.push_done(text, bigint[], text[]) from public, anon, authenticated;
grant execute on function private.push_on(text, jsonb), private.push_off(text, text), private.alert_list(text), private.alert_read(text, bigint, bigint), private.alert_set(text, text[], boolean), private.alert_test(text), public.push_on(text, jsonb), public.push_off(text, text), public.alert_list(text), public.alert_read(text, bigint, bigint), public.alert_set(text, text[], boolean), public.alert_test(text) to authenticated;
grant execute on function public.push_keys(text, jsonb), public.push_take(text, int), public.push_done(text, bigint[], text[]) to service_role;
commit;
