-- Alerts on the phone, also when the app is closed. The phone's own browser brings them (Web Push), so there is no other account and no cost.
-- An alert is kept as a kind and a few parts (names, dates, a shift). The words are put together later, in the language of the phone.
-- Salary amounts, PAN and account numbers are never written here. Only a message is kept as it was typed, for the person it was sent to, and any amount or number in it is hidden when the words are made.
-- Nobody is told about what they did themselves.
do $$ declare x text := case when exists (select 1 from pg_namespace where nspname = 'extensions') then 'extensions' else 'public' end; begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then execute format('create extension if not exists pg_net with schema %I', x); end if;      -- calls the sending service, after the change is saved
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron with schema pg_catalog; end if;   -- the clock, for reminders
end $$;
begin;
-- One row holds the keys of this app and the address of the sending service. The service fills them in by itself, once.
create table private.push (
  one boolean primary key default true check (one), url text, pub text, priv text, made_at timestamptz,
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- Alerts go only to the four companies that make phones and browsers.
  hosts text not null default '^https://(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/[!-~]+$'
);
insert into private.push default values;
-- Phones that asked for alerts. They go with the login: a new password, a stopped login or leaving ends them at once.
create table private.phones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.members (user_id) on delete cascade,
  app text not null check (app in ('owner', 'staff')),
  endpoint text not null unique check (length(endpoint) between 20 and 1500),
  p256dh text not null check (p256dh ~ '^B[A-Za-z0-9_-]{86}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  lang text not null default 'en' check (lang in ('en', 'hi', 'kn', 'te')),
  made_at timestamptz not null default now(), seen_at timestamptz not null default now(), ok_at timestamptz, tests int not null default 0, tested_at timestamptz
);
create index phones_user on private.phones (user_id, app);
-- What each person was told. `key` stops a second telling. A newer alert with the same `tag` takes the place of one that was not read.
create table public.alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.members (user_id) on delete cascade,
  app text not null check (app in ('owner', 'staff')), kind text not null check (kind ~ '^[a-z]{2,20}$'),
  key text not null, tag text not null, p jsonb not null default '{}', go text not null default '',
  at timestamptz not null default clock_timestamp(), until timestamptz not null, read_at timestamptz,
  unique (user_id, app, key)
);
create index alerts_list on public.alerts (user_id, app, id desc);
create index alerts_tag on public.alerts (tag) where read_at is null;
create index alerts_at on public.alerts (at);
-- What still has to go out. A row is removed when the phone's company has taken it.
create table private.sends (
  alert_id bigint not null references public.alerts (id) on delete cascade, phone_id uuid not null references private.phones (id) on delete cascade,
  tries int not null default 0, next_at timestamptz not null default now(), primary key (alert_id, phone_id)
);
create index sends_next on private.sends (next_at);
create index sends_phone on private.sends (phone_id);
alter table private.push enable row level security; alter table private.phones enable row level security; alter table private.sends enable row level security; alter table public.alerts enable row level security;
create policy "read your own" on public.alerts for select to authenticated using (user_id = (select auth.uid()));

/* ---------- telling ---------- */
-- Wakes the sending service, once for each save. It is asked only after the save is complete.
create function private.poke() returns void language plpgsql volatile security definer set search_path = '' as $$
declare p private.push;
begin
  if current_setting('app.poked', true) = '1' then return; end if;
  select * into p from private.push; if p.url is null or p.pub is null then return; end if;
  perform net.http_post(url := p.url, body := '{"do":"send"}'::jsonb, params := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-alerts-key', p.secret), timeout_milliseconds := 20000);
  perform set_config('app.poked', '1', true);
exception when others then raise warning 'alerts, waking: %', sqlerrm;
end $$;
-- `wait` lets quick changes one after another become one alert.
create function private.tell(who uuid[], a text, kd text, k text, tg text, pp jsonb, g text, lasts interval default '3 days', wait interval default '0', me uuid default null) returns void language plpgsql volatile security definer set search_path = '' as $$
declare u uuid; i bigint; n int; now1 boolean := false;
begin
  for u in select distinct x from unnest(who) x where x is not null and x is distinct from coalesce(me, auth.uid()) loop
    insert into public.alerts (user_id, app, kind, key, tag, p, go, until) values (u, a, kd, k, tg, jsonb_strip_nulls(pp), coalesce(g, ''), clock_timestamp() + lasts) on conflict (user_id, app, key) do nothing returning id into i;
    if i is null then continue; end if;
    delete from public.alerts x where x.user_id = u and x.app = a and x.tag = tg and x.id <> i and x.read_at is null;
    insert into private.sends (alert_id, phone_id, next_at) select i, f.id, now() + wait from private.phones f where f.user_id = u and f.app = a;
    get diagnostics n = row_count; now1 := now1 or n > 0;
  end loop;
  if now1 and wait = '0' then perform private.poke(); end if;
end $$;
-- An alert that is no longer true goes away.
create function private.untell(tg text, a text default null) returns void language sql volatile security definer set search_path = '' as $$
  delete from public.alerts where tag = tg and read_at is null and (a is null or app = a) $$;

create function private.owners_of(st text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.members where role = 'owner' and (stores is null or st = any (stores)) $$;
create function private.bosses_of(st text, but text default null) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.user_id), '{}') from public.members m join public.docs d on d.coll = 'managers' and d.id = m.staff_id and not d.gone
  where m.role = 'staff' and not m.must_change and m.store_id = st and st <> '' and m.staff_id is distinct from but $$;
create function private.login_of(person text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.members where role = 'staff' and staff_id = person and not must_change $$;
create function private.named(c text, i text) returns text language sql stable security definer set search_path = '' as $$ select left(data ->> 'name', 60) from public.docs where coll = c and id = i $$;
create function private.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function private.ms(x jsonb) returns timestamptz language sql immutable set search_path = '' as $$ select case when jsonb_typeof(x) = 'number' and x::text::numeric between 1e12 and 1e13 then to_timestamp(x::text::numeric / 1000) end $$;
create function private.ymd(x text) returns date language plpgsql immutable set search_path = '' as $$ begin return case when x ~ '^\d{4}-\d\d-\d\d$' then x::date end; exception when others then return null; end $$;
create function private.numb(x text) returns numeric language sql immutable set search_path = '' as $$ select case when x ~ '^-?\d{1,15}(\.\d+)?$' then x::numeric else 0 end $$;

/* ---------- what happens in the owner's records ---------- */
create function private.alert_docs() returns trigger language plpgsql volatile security definer set search_path = '' as $$
declare o jsonb; n jsonb; c text := new.coll; k text; a jsonb; b jsonb; x jsonb; st text; who text; ts timestamptz; d date := private.today(); w date; net numeric; got numeric; ks text[];
begin
  begin
    if tg_op = 'UPDATE' and not old.gone then o := old.data; end if; if not new.gone then n := new.data; end if;
    if o is not distinct from n then return null; end if; st := coalesce(n, o) ->> 'storeId';

    -- A shift report came in from a shift incharge or a manager.
    if c = 'days' and n is not null and private.ymd(n ->> 'date') >= d - 3 then
      for k in select jsonb_object_keys(coalesce(n -> 'shifts', '{}')) loop
        a := o -> 'shifts' -> k; b := n -> 'shifts' -> k; if a is not distinct from b or private.numb(b ->> 'done') = 0 then continue; end if;
        perform private.untell('late-' || new.id || '-' || k);
        if coalesce(b -> 'by' ->> 'k', '') not in ('s', 'm') or b ->> 'ok' is not null or (a - 'ok') is not distinct from (b - 'ok') then continue; end if;
        x := jsonb_build_object('s', k, 'd', n ->> 'date', 'n', left(b -> 'by' ->> 'name', 60), 'st', private.named('stores', st), 'again', case when private.numb(a ->> 'done') > 0 then true end); who := nullif(b -> 'by' ->> 'id', '');
        perform private.tell(private.owners_of(st) || private.bosses_of(st, who), 'owner', 'report', 'report-' || new.id || '-' || k || '-' || (b ->> 'done'), 'report-' || new.id || '-' || k, x, 'report/' || st || '/' || (n ->> 'date') || '/' || k, '3 days', case when x ->> 'again' is not null then interval '2 minutes' else '0' end);
      end loop;

    -- Shifts in a roster: each person hears only about their own days, from today on.
    elsif c = 'rosters' and n is not null then
      w := private.ymd(n ->> 'week'); if w is null or w + 6 < d then return null; end if; ks := private.diff(o -> 't', n -> 't'); if cardinality(ks) = 0 then return null; end if;
      ts := coalesce(private.ms(n -> 'at'), clock_timestamp()); if ts < now() - interval '1 day' then return null; end if; who := nullif(n -> 'by' ->> 'id', ''); x := jsonb_build_object('w', w, 'e', w + 6);
      foreach k in array ks loop
        select coalesce(jsonb_object_agg(e.key, e.value), '{}') into a from jsonb_each(coalesce(o -> 'p' -> k, '{}')) e where e.key >= d::text; select coalesce(jsonb_object_agg(e.key, e.value), '{}') into b from jsonb_each(coalesce(n -> 'p' -> k, '{}')) e where e.key >= d::text;
        if a = b or k is not distinct from who then continue; end if;
        perform private.tell(private.login_of(k), 'staff', 'roster', 'roster-' || w || '-' || extract(epoch from ts), 'roster-' || w, x || jsonb_build_object('again', case when a <> '{}' then true end), 'roster/' || w, '5 days', '2 minutes');
      end loop;
      if exists (select 1 from jsonb_each(coalesce(n -> 'p', '{}')) p, jsonb_each_text(p.value) v where v.value <> 'O') then perform private.untell('rosterlate-' || new.id); end if;
      if who is not null then perform private.tell(private.owners_of(st) || private.bosses_of(st, who), 'owner', 'rosterin', 'rosterin-' || new.id || '-' || extract(epoch from ts), 'rosterin-' || new.id, x || jsonb_build_object('n', left(n -> 'by' ->> 'name', 60), 'st', private.named('stores', st)), 'roster/' || st || '/' || w, '3 days', '2 minutes'); end if;

    -- Salary paid. Only the month is told, never the amount.
    elsif c in ('wages', 'closed') and n is not null then
      st := split_part(new.id, '_', 1); a := coalesce(o -> case c when 'wages' then 'p' else 'paid' end, '{}'); b := coalesce(n -> case c when 'wages' then 'p' else 'paid' end, '{}');
      foreach k in array private.diff(a, b) loop
        got := null; net := null;
        if c = 'closed' then ts := private.ms(b -> k);
        else
          if jsonb_typeof(b -> k) is distinct from 'array' or jsonb_array_length(b -> k) <= coalesce(jsonb_array_length(case when jsonb_typeof(a -> k) = 'array' then a -> k end), 0) then continue; end if;
          select max(private.ms(e -> 'at')), sum(private.numb(e ->> 'a')) into ts, got from jsonb_array_elements(b -> k) e;
          select private.numb(r ->> 'net') into net from public.docs z, jsonb_array_elements(case when jsonb_typeof(z.data -> 'rows') = 'array' then z.data -> 'rows' else '[]' end) r where z.coll = 'closed' and z.id = new.id and not z.gone and r ->> 'id' = k;
        end if;
        if ts is null or ts < now() - interval '2 days' then continue; end if;
        perform private.tell(private.login_of(k), 'staff', 'paid', 'paid-' || split_part(new.id, '_', 2) || '-' || extract(epoch from ts), 'paid-' || split_part(new.id, '_', 2), jsonb_build_object('m', split_part(new.id, '_', 2), 'part', case when got < net - 0.5 then true end), 'pay', '7 days');
      end loop;

    elsif c = 'warnings' then
      if n is null then perform private.untell('warn-' || new.id); elsif o is null and private.ymd(n ->> 'date') >= d - 7 then perform private.tell(private.login_of(n ->> 'staffId'), 'staff', 'warn', 'warn-' || new.id, 'warn-' || new.id, '{}', 'warns', '7 days'); end if;
    elsif c = 'letters' and n ->> 'sentAt' is distinct from o ->> 'sentAt' and private.ms(n -> 'sentAt') > now() - interval '2 days' then
      perform private.tell(private.login_of(new.id), 'staff', 'letter', 'letter-' || (n ->> 'sentAt'), 'letter', '{}', 'letter', '7 days');

    -- Bank or PAN details changed. An owner should check them before the next salary, and the person should know when someone else did it.
    elsif c = 'ids' then
      if n is null then perform private.untell('bank-' || new.id); return null; end if;
      ks := (select coalesce(array_agg(y), '{}') from unnest(private.diff(o, n)) y where y not in ('at', 'by', 'byName', 'checked'));
      if cardinality(ks) = 0 then if n ->> 'checked' = 'true' then perform private.untell('bank-' || new.id); end if; return null; end if; if private.ms(n -> 'at') < now() - interval '1 day' then return null; end if;
      select data ->> 'storeId' into st from public.docs where coll = 'staff' and id = new.id; x := jsonb_build_object('n', private.named('staff', new.id), 'st', private.named('stores', st), 'by', case when n ->> 'by' is distinct from new.id then left(n ->> 'byName', 60) end);
      if n ->> 'checked' = 'false' then perform private.tell(private.owners_of(st), 'owner', 'bank', 'bank-' || new.id || '-' || (n ->> 'at'), 'bank-' || new.id, x, 'person/' || new.id, '7 days'); end if;
      if ks && array['holder', 'acct', 'ifsc', 'bank', 'upi'] and n ->> 'by' is distinct from new.id then perform private.tell(private.login_of(new.id), 'staff', 'ids', 'ids-' || (n ->> 'at'), 'ids', '{}', 'ids', '7 days'); end if;

    elsif c = 'managers' and n is null then delete from public.alerts z using public.members m where m.staff_id = new.id and z.user_id = m.user_id and z.app = 'owner';
    elsif c = 'licences' and (n is null or n ->> 'expiry' is distinct from o ->> 'expiry') then perform private.untell('lic-' || new.id);
    elsif c = 'tasks' and (n is null or n ->> 'done' = 'true' or n ->> 'due' is distinct from o ->> 'due') then perform private.untell('task-' || new.id); end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;   -- an alert never stops a save
  return null;
end $$;
create trigger alert after insert or update on public.docs for each row when (new.coll in ('days', 'rosters', 'wages', 'closed', 'warnings', 'letters', 'ids', 'managers', 'licences', 'tasks')) execute function private.alert_docs();

/* ---------- messages, rules and requests ---------- */
create function private.alert_shared() returns trigger language plpgsql volatile security definer set search_path = '' as $$
declare o jsonb; n jsonb; t jsonb; q jsonb; st text; s text; us uuid[];
begin
  begin
    if tg_op = 'UPDATE' and not old.gone then o := old.data; end if; if not new.gone then n := new.data; end if;
    if new.coll = 'notices' then
      if n is null then delete from public.alerts where tag = 'msg-' || new.id; return null; end if; if o is not null or private.ms(n -> 'ts') < now() - interval '1 day' then return null; end if; t := coalesce(n -> 'to', '{}');
      select array_agg(m.user_id) into us from public.members m where m.role = 'staff' and not m.must_change and coalesce(nullif(t ->> 'staffId', ''), m.staff_id) = m.staff_id and coalesce(nullif(t ->> 'storeId', ''), m.store_id, '') = coalesce(m.store_id, '')
        and coalesce(nullif(t ->> 'team', ''), m.team, '') = coalesce(m.team, '') and coalesce(nullif(t ->> 'shift', ''), m.shift, '') = coalesce(m.shift, '');
      if n ->> 'auto' is not null then perform private.tell(us, 'staff', 'prize', 'msg-' || new.id, 'msg-' || new.id, '{}', 'note/' || new.id, '7 days');
      else perform private.tell(us, 'staff', 'msg', 'msg-' || new.id, 'msg-' || new.id, jsonb_build_object('t', left(n ->> 'title', 120), 'b', left(n ->> 'body', 300), 'hot', case when n ->> 'urgent' = 'true' then true end), 'note/' || new.id, '7 days'); end if;
    elsif new.coll = 'policy' then
      if n ->> 'v' is not null and n ->> 'v' is distinct from o ->> 'v' and coalesce(private.ms(n -> 'at'), now()) > now() - interval '1 day' then select array_agg(user_id) into us from public.members where role = 'staff' and not must_change; perform private.tell(us, 'staff', 'rules', 'rules-' || (n ->> 'v'), 'rules', '{}', 'rules', '7 days'); end if;
    elsif new.coll = 'replies' and n ->> 'kind' = 'request' then
      q := n -> 'data'; s := n ->> 'staffId'; select data ->> 'storeId' into st from public.docs where coll = 'staff' and id = s; t := jsonb_build_object('ty', q ->> 'type', 'f', private.ymd(q ->> 'from'), 'e', private.ymd(q ->> 'to'));
      if o is null then perform private.tell(private.owners_of(st), 'owner', 'request', 'req-' || new.id, 'req-' || new.id, t || jsonb_build_object('n', private.named('staff', s), 'st', private.named('stores', st)), 'requests', '7 days');
      elsif n ->> 'status' is distinct from o ->> 'status' and n ->> 'status' in ('yes', 'no') then
        perform private.untell('req-' || new.id); perform private.tell(private.login_of(s), 'staff', 'answered', 'answered-' || new.id || '-' || (n ->> 'status'), 'answered-' || new.id, t || jsonb_build_object('ok', n ->> 'status' = 'yes'), 'ask', '7 days');
      end if;
    end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return null;
end $$;
create trigger alert after insert or update on public.shared for each row when (new.coll in ('notices', 'policy', 'replies')) execute function private.alert_shared();

/* ---------- help desk ---------- */
-- A new question is a row in tickets. What is written after it is a row in chats. A private question goes to owners only.
create function private.alert_help() returns trigger language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb := new.data; t text; side text; me uuid; tp text; st text := new.data ->> 'storeId'; us uuid[]; x jsonb; g text;
begin
  begin
    t := case new.coll when 'tickets' then new.id else d ->> 't' end; g := 'ticket/' || t;
    if new.gone then delete from public.alerts where tag = 'help-' || t; return null; end if; if tg_op = 'UPDATE' then return null; end if;
    if new.coll = 'tickets' then side := d -> 'by' ->> 'side'; me := (d -> 'by' ->> 'u')::uuid; tp := d ->> 'type'; if private.ms(d -> 'ts') < now() - interval '1 day' then return null; end if;
    else side := d ->> 'side'; me := (d ->> 'u')::uuid; select data ->> 'type' into tp from public.help where coll = 'tickets' and id = t; end if;
    if side in ('o', 'm') then perform private.untell('help-' || t, 'owner'); end if;   -- answered, so the others need not
    x := jsonb_build_object('ty', tp, 'kd', d ->> 'kind', 'n', case when d ->> 'kind' = 'ask' then coalesce(private.named('staff', d ->> 'staffId'), d ->> 'name') else coalesce(d ->> 'name', d -> 'by' ->> 'name') end, 'st', private.named('stores', st), 'new', case when new.coll = 'tickets' then true end);
    if d ? 'state' then
      -- The state is a row of its own, just after the words that came with it. Those words were told already.
      if exists (select 1 from public.help where coll = 'chats' and data ->> 't' = t and data ->> 'u' = d ->> 'u' and data ->> 'ts' = (private.numb(d ->> 'ts') - 1)::bigint::text and not data ? 'state') and d ->> 'state' <> 'done' then return null; end if;
      if d ->> 'state' = 'done' and side in ('o', 'm') and d ->> 'kind' = 'ask' then perform private.tell(private.login_of(d ->> 'staffId'), 'staff', 'helpdone', 'help-' || new.id, 'help-' || t, x - 'n' - 'st', g, '7 days', '0', me); return null; end if;
      if d ->> 'state' <> 'open' then return null; end if;
    end if;
    if side = 's' then perform private.tell(private.owners_of(st) || case when d ->> 'priv' = 'true' then '{}' else private.bosses_of(st) end, 'owner', 'help', 'help-' || new.id, 'help-' || t, x, g, '7 days', '0', me);
    elsif d ->> 'kind' = 'ask' then perform private.tell(private.login_of(d ->> 'staffId'), 'staff', 'helpans', 'help-' || new.id, 'help-' || t, x - 'n' - 'st', g, '7 days', '0', me);
    else us := case when side = 'm' then private.owners_of(st) when d ->> 'priv' = 'true' then '{}' else private.bosses_of(st) end; perform private.tell(us, 'owner', 'issue', 'help-' || new.id, 'help-' || t, x, g, '7 days', '0', me); end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;
  return null;
end $$;
create trigger alert after insert or update on public.help for each row execute function private.alert_help();

-- An owner who may see fewer stores from now on, or a person who moved to another store, does not keep the old alerts of the owner app.
create function private.alert_members() returns trigger language plpgsql volatile security definer set search_path = '' as $$
begin delete from public.alerts where user_id = new.user_id and app = 'owner'; return null; end $$;
create trigger alert after update on public.members for each row when (old.stores is distinct from new.stores or old.store_id is distinct from new.store_id) execute function private.alert_members();

/* ---------- the clock: shifts, missing reports and rosters, licences, tasks and salary day ---------- */
create function private.shifts_of(st jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(st -> 'shifts') = 'array' and st -> 'shifts' <> '[]' then st -> 'shifts' else '[{"name":"Morning","start":"06:00","end":"15:00"},{"name":"Evening","start":"14:00","end":"23:00"},{"name":"Night","start":"22:00","end":"07:00"}]' end $$;
create function private.hm(x text) returns interval language sql immutable set search_path = '' as $$ select case when x ~ '^([01]?\d|2[0-3]):[0-5]\d$' then x::interval end $$;
-- The shift of one person on one day: the roster first, then the usual shift and weekly off. Nothing on an off day, on leave, or marked absent.
create function private.shift_on(person text, s jsonb, st jsonb, day date) returns text language plpgsql stable security definer set search_path = '' as $$
declare r jsonb; v text; ok boolean;
begin
  select data into r from public.docs where coll = 'rosters' and id = (s ->> 'storeId') || '_' || (date_trunc('week', day::timestamp)::date)::text and not gone;
  if r -> 'm' -> person -> day::text ->> 'a' in ('L', 'A', 'O') then return null; end if; v := r -> 'p' -> person ->> day::text; if v = 'O' then return null; end if;
  select exists (select 1 from jsonb_array_elements(private.shifts_of(st)) e where e ->> 'name' = v) into ok;
  if not ok then if s ->> 'off' = extract(dow from day)::int::text then return null; end if; v := s ->> 'shift'; end if;
  if exists (select 1 from public.shared where staff_id = person and coll = 'replies' and not gone and data ->> 'kind' = 'request' and data ->> 'status' = 'yes' and data -> 'data' ->> 'type' = 'leave' and data -> 'data' ->> 'from' <= day::text and coalesce(nullif(data -> 'data' ->> 'to', ''), data -> 'data' ->> 'from') >= day::text) then return null; end if;
  return (select e ->> 'name' from jsonb_array_elements(private.shifts_of(st)) e where e ->> 'name' = v limit 1);
end $$;
-- One automatic check of the app, as the owner set it: null when it is off.
create function private.rule(k text, dflt numeric) returns numeric language sql stable security definer set search_path = '' as $$
  select case when r ->> 'on' = 'false' then null else coalesce(nullif(private.numb(r ->> 'v'), 0), dflt) end from (select (select data -> 'rules' -> k from public.docs where coll = 'settings' and id = 'app' and not gone) r) x $$;

create function private.alerts_clock(t timestamptz default now()) returns void language plpgsql volatile security definer set search_path = '' as $$
declare l timestamp := t at time zone 'Asia/Kolkata'; d date := l::date; h time := l::time; r record; e jsonb; a timestamptz; z timestamptz; day date; w date; us uuid[]; cfg jsonb; n int; m text; pd date; sp date; st text[]; x text;
begin
  if exists (select 1 from private.sends where next_at <= now()) then perform private.poke(); end if;   -- anything that waits, or has to be tried again
  if extract(minute from l)::int % 5 <> 0 then return; end if;

  -- One hour before a shift.
  begin
    for r in select m1.user_id, m1.staff_id, s.data s, o.data o from public.members m1 join public.docs s on s.coll = 'staff' and s.id = m1.staff_id and not s.gone join public.docs o on o.coll = 'stores' and o.id = s.data ->> 'storeId' and not o.gone
      where m1.role = 'staff' and not m1.must_change and coalesce(s.data ->> 'active', '') <> 'false' and coalesce(o.data ->> 'active', '') <> 'false' and coalesce(s.data ->> 'team', '') not in ('house', 'guard') loop
      foreach day in array array[d, d + 1] loop
        if coalesce(r.s ->> 'joined', '') > day::text then continue; end if;
        if not exists (select 1 from jsonb_array_elements(private.shifts_of(r.o)) q where t >= (day + private.hm(q ->> 'start') - interval '60 minutes') at time zone 'Asia/Kolkata' and t < (day + private.hm(q ->> 'start') - interval '10 minutes') at time zone 'Asia/Kolkata') then continue; end if;
        x := private.shift_on(r.staff_id, r.s, r.o, day); if x is null then continue; end if;
        select q into e from jsonb_array_elements(private.shifts_of(r.o)) q where q ->> 'name' = x limit 1; a := (day + private.hm(e ->> 'start')) at time zone 'Asia/Kolkata';
        if t >= a - interval '60 minutes' and t < a - interval '10 minutes' then perform private.tell(array[r.user_id], 'staff', 'shift', 'shift-' || day || '-' || x, 'shift', jsonb_build_object('s', x, 'h', e ->> 'start', 'd', day), 'roster', a - t); end if;
      end loop;
    end loop;
  exception when others then raise warning 'alerts, shifts: %', sqlerrm; end;

  -- A shift is over and its report did not come: its incharge is reminded after half an hour. Without an incharge who has a login, the manager is.
  begin
    if private.rule('report', 3) is not null then
      for r in select o.id, o.data o from public.docs o where o.coll = 'stores' and not o.gone and coalesce(o.data ->> 'active', '') <> 'false' loop
        foreach day in array array[d - 1, d] loop
          for e in select q from jsonb_array_elements(private.shifts_of(r.o)) q loop
            x := e ->> 'name'; z := (day + private.hm(e ->> 'end') + case when private.hm(e ->> 'end') <= private.hm(e ->> 'start') then interval '1 day' else '0' end) at time zone 'Asia/Kolkata';
            if z is null or t < z + interval '30 minutes' or t > z + interval '4 hours' or day::text < coalesce(r.o ->> 'since', '') then continue; end if;
            if private.numb((select data -> 'shifts' -> x ->> 'done' from public.docs where coll = 'days' and id = r.id || '_' || day and not gone)) > 0 then continue; end if;
            if coalesce(r.o ->> 'since', '') = '' and not exists (select 1 from public.docs where coll = 'days' and not gone and data ->> 'storeId' = r.id and data ->> 'date' <= day::text) then continue; end if;
            select array_agg(m1.user_id) into us from public.members m1 join public.docs s on s.coll = 'staff' and s.id = m1.staff_id and not s.gone where m1.role = 'staff' and m1.store_id = r.id and m1.team = 'si' and not m1.must_change and private.shift_on(m1.staff_id, s.data, r.o, day) = x;
            e := jsonb_build_object('s', x, 'd', day, 'st', left(r.o ->> 'name', 60));
            if us is not null then perform private.tell(us, 'staff', 'late', 'late-' || r.id || '_' || day || '-' || x, 'late-' || r.id || '_' || day || '-' || x, e, 'report/' || day || '/' || x, '12 hours');
            else perform private.tell(private.bosses_of(r.id), 'owner', 'late', 'late-' || r.id || '_' || day || '-' || x, 'late-' || r.id || '_' || day || '-' || x, e, 'report/' || r.id || '/' || day || '/' || x, '12 hours'); end if;
          end loop;
        end loop;
      end loop;
    end if;
  exception when others then raise warning 'alerts, reports: %', sqlerrm; end;

  -- From Friday the roster of the next week should be there. On Monday and Tuesday, the one of this week.
  begin
    if h >= '10:00' and h < '20:00' and extract(isodow from d) in (1, 2, 5, 6, 7) and private.rule('roster', 1) is not null then
      w := date_trunc('week', d::timestamp)::date + case when extract(isodow from d) >= 5 then 7 else 0 end;
      for r in select o.id, o.data o from public.docs o where o.coll = 'stores' and not o.gone and coalesce(o.data ->> 'active', '') <> 'false'
        and exists (select 1 from public.docs q where q.coll = 'rosters' and not q.gone and q.data ->> 'storeId' = o.id)
        and not exists (select 1 from public.docs q, jsonb_each(coalesce(q.data -> 'p', '{}')) p, jsonb_each_text(p.value) v where q.coll = 'rosters' and q.id = o.id || '_' || w and not q.gone and v.value <> 'O')
        and (select count(*) from public.docs s where s.coll = 'staff' and not s.gone and s.data ->> 'storeId' = o.id and coalesce(s.data ->> 'active', '') <> 'false' and coalesce(s.data ->> 'team', '') not in ('house', 'guard')) >= 2 loop
        select array_agg(user_id) into us from public.members where role = 'staff' and store_id = r.id and team = 'si' and not must_change; e := jsonb_build_object('w', w, 'e', w + 6, 'st', left(r.o ->> 'name', 60)); x := 'rosterlate-' || r.id || '_' || w;
        if us is not null then perform private.tell(us, 'staff', 'rosterlate', x || '-' || d, x, e, 'roster/' || w, '12 hours'); else perform private.tell(private.bosses_of(r.id), 'owner', 'rosterlate', x || '-' || d, x, e, 'roster/' || r.id || '/' || w, '12 hours'); end if;
      end loop;
    end if;
  exception when others then raise warning 'alerts, rosters: %', sqlerrm; end;

  if h >= '09:00' and h < '21:00' then
    -- Licences: 60 days before (or what the owner set), 30 days, 7 days, and when it is over.
    begin
      if private.rule('licence', 60) is not null then
        for r in select q.id, q.data q, private.ymd(q.data ->> 'expiry') due, left(o.data ->> 'name', 60) nm from public.docs q join public.docs o on o.coll = 'stores' and o.id = q.data ->> 'storeId' and not o.gone and coalesce(o.data ->> 'active', '') <> 'false' where q.coll = 'licences' and not q.gone loop
          n := r.due - d; if n is null or n > private.rule('licence', 60) or n < -30 then continue; end if;
          perform private.tell(private.owners_of(r.q ->> 'storeId'), 'owner', 'licence', 'lic-' || r.id || '-' || r.due || '-' || case when n < 0 then 'x' when n <= 7 then '7' when n <= 30 then '30' else '60' end, 'lic-' || r.id, jsonb_build_object('t', left(r.q ->> 'name', 80), 'st', r.nm, 'd', r.due, 'over', case when n < 0 then true end), 'licences/' || (r.q ->> 'storeId'), '3 days');
        end loop;
      end if;
    exception when others then raise warning 'alerts, licences: %', sqlerrm; end;
    -- Tasks, on the day they are due. One written on that same day waits until the evening.
    begin
      if private.rule('tasks', 1) is not null then
        for r in select q.id, q.data q, private.ymd(q.data ->> 'due') due, q.at from public.docs q where q.coll = 'tasks' and not q.gone and coalesce(q.data ->> 'done', '') <> 'true' and q.data ->> 'due' between (d - 3)::text and d::text loop
          if h < '18:00' and r.at > (d + time '09:00') at time zone 'Asia/Kolkata' then continue; end if;
          perform private.tell(private.owners_of(nullif(r.q ->> 'storeId', '')), 'owner', 'task', 'task-' || r.id || '-' || r.due, 'task-' || r.id, jsonb_build_object('t', left(r.q ->> 'title', 120), 'st', private.named('stores', r.q ->> 'storeId'), 'd', r.due, 'over', case when r.due < d then true end), 'tasks', '2 days');
        end loop;
      end if;
    exception when others then raise warning 'alerts, tasks: %', sqlerrm; end;
    -- Salary day: the day before, the day itself, and the day after, as long as someone is still to be paid.
    begin
      if private.rule('payday', 1) is not null then
        select data into cfg from public.docs where coll = 'settings' and id = 'app' and not gone; n := case when cfg ->> 'payEnd' is null then 20 else private.numb(cfg ->> 'payEnd') end; if n not between 1 and 27 then n := 0; end if;
        w := date_trunc('month', d::timestamp)::date + case when n > 0 and extract(day from d) > n then interval '1 month' else '0' end;   -- the salary month of today; the one before it is paid now
        m := to_char(w - interval '1 month', 'YYYY-MM'); sp := case when n > 0 then (w - interval '1 month')::date + n - 1 else w - 1 end;
        pd := w + least(greatest(coalesce(nullif(private.numb(cfg ->> 'payDay')::int, 0), 6), 1), extract(day from w + interval '1 month' - interval '1 day')::int) - 1;
        if d - pd between -1 and 1 then
          -- Stores where the month is not closed yet, or where someone is not paid in full.
          select array_agg(o.id) into st from public.docs o left join public.docs c on c.coll = 'closed' and c.id = o.id || '_' || m and not c.gone left join public.docs g on g.coll = 'wages' and g.id = o.id || '_' || m and not g.gone
            where o.coll = 'stores' and not o.gone and coalesce(o.data ->> 'active', '') <> 'false' and coalesce(o.data ->> 'payFrom', '') <= sp::text and case when jsonb_typeof(c.data -> 'rows') = 'array' then exists (select 1 from jsonb_array_elements(c.data -> 'rows') q
              where private.numb(q ->> 'net') > 0 and private.numb(q ->> 'final') <= 1 and c.data -> 'paid' ->> (q ->> 'id') is null
                and coalesce((select sum(private.numb(y ->> 'a')) from jsonb_array_elements(case when jsonb_typeof(g.data -> 'p' -> (q ->> 'id')) = 'array' then g.data -> 'p' -> (q ->> 'id') else '[]' end) y), 0) < private.numb(q ->> 'net'))
              else exists (select 1 from public.docs y where y.coll = 'days' and not y.gone and y.data ->> 'storeId' = o.id and y.data ->> 'date' between (sp - 31)::text and sp::text) end;
          for r in select user_id, (select string_agg(private.named('stores', i), ', ' order by private.named('stores', i)) from unnest(st) i where stores is null or i = any (stores)) nm from public.members where role = 'owner' loop
            if r.nm is not null then perform private.tell(array[r.user_id], 'owner', 'payday', 'payday-' || m || '-' || case d - pd when -1 then 'a' when 0 then 'b' else 'c' end, 'payday-' || m, jsonb_build_object('m', m, 'd', pd, 'w', d - pd, 'st', left(r.nm, 120)), 'salary/' || m, '1 day'); end if;
          end loop;
        end if;
      end if;
    exception when others then raise warning 'alerts, salary day: %', sqlerrm; end;
  end if;
  -- Old alerts and the clock's own notes are cleared at night.
  if h >= '03:00' and h < '03:05' then
    delete from public.alerts where at < now() - interval '45 days' or (read_at is not null and at < now() - interval '30 days');
    begin execute 'delete from cron.job_run_details where end_time < now() - interval ''2 days'''; exception when others then null; end;
  end if;
end $$;

/* ---------- what the apps may ask ---------- */
create function private.alert_app(a text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = (select auth.uid()) and not m.must_change and case m.role when 'owner' then a = 'owner' else a = 'staff' or (a = 'owner' and private.is_boss(m.staff_id)) end) $$;
create function private.alerts_info(a text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.alert_app(a) then jsonb_build_object('key', (select pub from private.push where url is not null), 'phones', (select count(*) from private.phones where user_id = (select auth.uid()) and app = a), 'new', (select count(*) from public.alerts where user_id = (select auth.uid()) and app = a and read_at is null and kind <> 'test'),
    'last', (select max(id) from public.alerts where user_id = (select auth.uid()) and app = a and kind <> 'test')) end $$;
create function public.alerts_info(a text) returns jsonb language sql stable security invoker set search_path = '' as $$ select private.alerts_info(a) $$;
create function private.alerts_on(a text, e text, k text, s text, l text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if not private.alert_app(a) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if e is null or e !~ (select hosts from private.push) then raise exception 'This phone cannot get alerts' using errcode = '22023'; end if;
  delete from private.phones where endpoint = e and (user_id <> u or app <> a);   -- the phone changed hands: what was still on its way to the other person goes too
  insert into private.phones (user_id, app, endpoint, p256dh, auth, lang) values (u, a, e, rtrim(k, '='), rtrim(s, '='), coalesce(l, 'en')) on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, seen_at = now();
  delete from private.phones where id in (select id from private.phones where user_id = u and app = a order by seen_at desc, made_at desc offset 8);
  return true;
end $$;
create function public.alerts_on(a text, e text, k text, s text, l text) returns boolean language sql volatile security invoker set search_path = '' as $$ select private.alerts_on(a, e, k, s, l) $$;
create function private.alerts_off(e text) returns void language sql volatile security definer set search_path = '' as $$ delete from private.phones where endpoint = e and user_id = (select auth.uid()) $$;
create function public.alerts_off(e text) returns void language sql volatile security invoker set search_path = '' as $$ select private.alerts_off(e) $$;
-- Marks some alerts as read, or all of one app when none are named. Gives back how many are left.
create function private.alerts_read(a text, ids bigint[]) returns int language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.alerts set read_at = now() where user_id = (select auth.uid()) and app = a and read_at is null and (ids is null or id = any (ids));
  return (select count(*) from public.alerts where user_id = (select auth.uid()) and app = a and read_at is null and kind <> 'test');
end $$;
create function public.alerts_read(a text, ids bigint[] default null) returns int language sql volatile security invoker set search_path = '' as $$ select private.alerts_read(a, ids) $$;
create function private.alerts_test(e text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare f private.phones; i bigint;
begin
  update private.phones set tests = case when tested_at > now() - interval '1 day' then tests + 1 else 1 end, tested_at = now() where endpoint = e and user_id = (select auth.uid()) and private.alert_app(app)
    and (tested_at is null or tested_at < now() - interval '1 day' or (tests < 20 and tested_at < now() - interval '4 seconds')) returning * into f;
  if f.id is null then return case when exists (select 1 from private.phones where endpoint = e and user_id = (select auth.uid())) then 'many' else 'off' end; end if;
  delete from public.alerts where user_id = f.user_id and app = f.app and kind = 'test';
  insert into public.alerts (user_id, app, kind, key, tag, until, read_at) values (f.user_id, f.app, 'test', 'test', 'test', now() + interval '10 minutes', null) returning id into i;
  insert into private.sends (alert_id, phone_id) values (i, f.id); perform private.poke(); return 'ok';
end $$;
create function public.alerts_test(e text) returns text language sql volatile security invoker set search_path = '' as $$ select private.alerts_test(e) $$;

/* ---------- used only by the sending service ---------- */
create function public.alerts_setup(u text, pu text, pr text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p private.push;
begin
  update private.push set pub = pu, priv = pr, made_at = now() where pub is null and pu ~ '^B[A-Za-z0-9_-]{86}$' and pr ~ '^[A-Za-z0-9_-]{43}$';   -- the first keys stay for good: every phone is tied to them
  update private.push set url = u where url is distinct from u and u ~ '^https?://[!-~]+$'; select * into p from private.push; return jsonb_build_object('pub', p.pub, 'priv', p.priv);
end $$;
-- Hands out what is due. Each one is lent for two minutes, so it goes out again if the service stops half way.
create function public.alerts_take(k text, n int default 100) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb;
begin
  if k is null or k is distinct from (select secret from private.push) then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from private.sends s using public.alerts a where a.id = s.alert_id and (a.until <= clock_timestamp() or a.read_at is not null or s.tries >= 8);
  with pick as (select s.alert_id, s.phone_id from private.sends s where s.next_at <= clock_timestamp() order by s.next_at, s.alert_id limit least(greatest(coalesce(n, 100), 1), 200) for update skip locked),
    lent as (update private.sends s set tries = s.tries + 1, next_at = clock_timestamp() + interval '2 minutes' from pick where s.alert_id = pick.alert_id and s.phone_id = pick.phone_id returning s.*)
  select jsonb_agg(jsonb_build_object('i', a.id, 'f', f.id, 'e', f.endpoint, 'k', f.p256dh, 's', f.auth, 'l', case a.app when 'owner' then 'en' else f.lang end, 'app', a.app, 'kind', a.kind, 'p', a.p, 'go', a.go, 'tag', a.tag, 'at', floor(extract(epoch from a.at) * 1000), 'ttl', greatest(60, floor(extract(epoch from a.until - clock_timestamp()))),
    'new', (select count(*) from public.alerts q where q.user_id = a.user_id and q.app = a.app and q.read_at is null and q.kind <> 'test')) order by a.id) into r from lent join public.alerts a on a.id = lent.alert_id join private.phones f on f.id = lent.phone_id;
  return coalesce(r, '[]');
end $$;
-- r: [{i, f, is: 'ok', 'gone', 'bad' or 'again', wait}]. A phone that is gone is forgotten.
create function public.alerts_sent(k text, r jsonb) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if k is null or k is distinct from (select secret from private.push) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update private.phones f set ok_at = now() from jsonb_array_elements(r) x where f.id = (x ->> 'f')::uuid and x ->> 'is' = 'ok';
  delete from private.phones f using jsonb_array_elements(r) x where f.id = (x ->> 'f')::uuid and x ->> 'is' = 'gone';
  delete from private.sends s using jsonb_array_elements(r) x where s.alert_id = (x ->> 'i')::bigint and s.phone_id = (x ->> 'f')::uuid and x ->> 'is' in ('ok', 'bad');
  update private.sends s set next_at = now() + greatest(make_interval(secs => least(private.numb(x ->> 'wait'), 7200)::int), least(interval '1 minute' * power(3, s.tries - 1), interval '3 hours')) from jsonb_array_elements(r) x where s.alert_id = (x ->> 'i')::bigint and s.phone_id = (x ->> 'f')::uuid and x ->> 'is' = 'again';
end $$;

revoke all on public.alerts from anon, authenticated, public; grant select on public.alerts to authenticated;
revoke all on private.push, private.phones, private.sends from anon, authenticated, public;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (n.nspname = 'private' and p.proname in ('poke', 'tell', 'untell', 'owners_of', 'bosses_of', 'login_of', 'named', 'today', 'ms', 'ymd', 'numb', 'alert_docs', 'alert_shared', 'alert_help', 'alert_members', 'shifts_of', 'hm', 'shift_on', 'rule', 'alert_app', 'alerts_clock', 'alerts_info', 'alerts_on', 'alerts_off', 'alerts_read', 'alerts_test'))
    or (n.nspname = 'public' and p.proname in ('alerts_info', 'alerts_on', 'alerts_off', 'alerts_read', 'alerts_test', 'alerts_setup', 'alerts_take', 'alerts_sent')) loop execute format('revoke execute on function %s from public, anon, authenticated', f); end loop; end $$;
grant execute on function private.alerts_info(text), private.alerts_on(text, text, text, text, text), private.alerts_off(text), private.alerts_read(text, bigint[]), private.alerts_test(text) to authenticated;
grant execute on function public.alerts_info(text), public.alerts_on(text, text, text, text, text), public.alerts_off(text), public.alerts_read(text, bigint[]), public.alerts_test(text) to authenticated;
grant execute on function public.alerts_setup(text, text, text), public.alerts_take(text, int), public.alerts_sent(text, jsonb) to service_role;
commit;
-- The clock looks every minute. Most of the time it finds nothing to do.
do $$ begin if to_regnamespace('cron') is not null then perform cron.schedule('alerts', '* * * * *', 'select private.alerts_clock()'); else raise warning 'pg_cron is not here: no reminders'; end if; end $$;
notify pgrst, 'reload schema';
