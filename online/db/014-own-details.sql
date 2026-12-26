-- 014: a person fills in their own missing details, and the store report is the only report.
-- Run after 013. Publish the service "join" and then the site. Nothing is deleted: reports of single shifts from before stay as they are.
begin;

/* ---------- a person's own details ----------
   Everyone can add what the owner and the manager left empty about them, from the staff app. Only what is empty: what is there already, only the store can change.
   PAN, Aadhaar and bank are checked by check_ids like always. A bank account that the person typed waits for an owner to confirm it. */
create or replace function private.check_ids() returns trigger language plpgsql security definer set search_path = '' as $$
declare d jsonb := new.data; o jsonb := '{}'; who public.members; k text; b text[] := array['holder', 'acct', 'ifsc', 'upi']; self text := nullif(current_setting('app.self', true), '');
begin
  if new.gone then new.data := '{}'; return new; end if;
  for k in select jsonb_object_keys(d) loop
    if k not in ('pan', 'aadhaar', 'holder', 'acct', 'ifsc', 'bank', 'upi', 'uan', 'esi', 'at', 'by', 'byName', 'checked') or length(d ->> k) > 120 then raise exception 'Check the details' using errcode = '22023'; end if;
  end loop;
  if coalesce(d ->> 'pan', '') !~ '^([A-Z]{5}[0-9]{4}[A-Z])?$' or coalesce(d ->> 'aadhaar', '') !~ '^([0-9]{4})?$' or coalesce(d ->> 'acct', '') !~ '^([0-9]{6,18})?$'
    or coalesce(d ->> 'ifsc', '') !~ '^([A-Z]{4}0[A-Z0-9]{6})?$' or coalesce(d ->> 'uan', '') !~ '^([0-9]{12})?$' or coalesce(d ->> 'esi', '') !~ '^([0-9]{10}|[0-9]{17})?$' then
    raise exception 'Check the details' using errcode = '22023'; end if;
  if tg_op = 'UPDATE' and not old.gone then o := old.data; end if;
  -- The person added it in the staff app: the service saves it and says who it was.
  if auth.uid() is null and self = new.id then select * into who from public.members where staff_id = self and role = 'staff'; else select * into who from public.members where user_id = auth.uid(); end if;
  d := d - array['at', 'by', 'byName', 'checked'];
  new.data := d || jsonb_build_object('at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint, 'by', coalesce(who.staff_id, who.role, 'owner'),
    'byName', case when who.role = 'staff' then (select data ->> 'name' from public.docs where coll = 'staff' and id = who.staff_id) else 'The owner' end,
    'checked', case when who.role = 'staff' then (select bool_and(coalesce(o ->> x, '') = coalesce(d ->> x, '')) from unnest(b) x) and coalesce((o ->> 'checked')::boolean, coalesce(d ->> 'acct', '') = '') else true end);
  return new;
end $$;

-- Only the service may call it, after core.js has checked every value. u: the login. me: parts of the staff record. nos: PAN, Aadhaar and bank.
create function public.details_save(u uuid, me jsonb, nos jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; s jsonb; x jsonb; a jsonb := '{}'; i jsonb := '{}'; k text; pays text[] := array['holder', 'acct', 'ifsc', 'upi'];
begin
  select * into m from public.members where user_id = u and role = 'staff' and not must_change; if m.staff_id is null then return '{"error":"login"}'; end if;
  select data into s from public.docs where coll = 'staff' and id = m.staff_id and not gone for update; if s is null or s ->> 'active' = 'false' then return '{"error":"shift"}'; end if;
  foreach k in array array['phone', 'gender', 'born', 'parent', 'address', 'edu'] loop
    if btrim(coalesce(me ->> k, '')) <> '' and length(me ->> k) <= 300 and btrim(coalesce(s ->> k, '')) = '' then a := a || jsonb_build_object(k, me ->> k); if k = 'parent' and me ->> 'parentOf' in ('S', 'D', 'W', 'C') then a := a || jsonb_build_object('parentOf', me ->> 'parentOf'); end if; end if;
  end loop;
  select case when gone then '{}' else data end into x from public.docs where coll = 'ids' and id = m.staff_id for update; x := coalesce(x, '{}');
  foreach k in array array['pan', 'aadhaar', 'holder', 'acct', 'ifsc', 'bank', 'upi', 'uan', 'esi'] loop
    if btrim(coalesce(nos ->> k, '')) <> '' and btrim(coalesce(x ->> k, '')) = '' then i := i || jsonb_build_object(k, nos ->> k); end if;
  end loop;
  -- The log gets one line for each, with the person's name, so the usual lines are left out here.
  perform set_config('app.quiet', '1', true); perform set_config('app.self', m.staff_id, true);
  if i <> '{}' then
    insert into public.docs (coll, id, data) values ('ids', m.staff_id, i)
      on conflict (coll, id) do update set gone = false, data = case when public.docs.gone then excluded.data else excluded.data || (select coalesce(jsonb_object_agg(e.key, e.value), '{}') from jsonb_each(public.docs.data) e where e.value not in ('""', 'null')) end;
  end if;
  if i ? 'acct' and coalesce(s -> 'docs' ->> 'bank', 'false') <> 'true' then s := s || jsonb_build_object('docs', case when jsonb_typeof(s -> 'docs') = 'object' then s -> 'docs' else '{}' end || '{"bank": true}'); end if;
  if a <> '{}' or i ? 'acct' then update public.docs set data = s || a where coll = 'staff' and id = m.staff_id; end if;
  perform set_config('app.quiet', '', true); perform set_config('app.self', '', true);
  if a <> '{}' then perform private.note('staff', 'details', 'done', m.staff_id, null, 'staff/' || m.staff_id, jsonb_build_object('keys', (select jsonb_agg(q) from jsonb_object_keys(a - 'parentOf') q)), jsonb_build_object('uid', u), 'staff'); end if;
  if i <> '{}' then perform private.note('bank', 'added', case when i ?| pays and coalesce((x || i) ->> 'acct', '') <> '' then 'waiting' else 'done' end, m.staff_id, null, 'ids/' || m.staff_id, jsonb_build_object('keys', (select jsonb_agg(q) from jsonb_object_keys(i) q)), jsonb_build_object('uid', u), 'staff'); end if;
  s := s || a; return jsonb_build_object('ok', true, 'ids', i, 'blank', (select coalesce(jsonb_agg(q), '[]') from unnest(array['phone', 'gender', 'born', 'parent', 'address', 'edu']) q where btrim(coalesce(s ->> q, '')) = ''));
end $$;
revoke execute on function public.details_save(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.details_save(uuid, jsonb, jsonb) to service_role;

/* ---------- attendance ----------
   Overtime is typed in Attendance now. It is one line in the log for the person, not an upload of Zepto's file. */
create or replace function private.note_att() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; k text; a jsonb; b jsonb; st text := new.data ->> 'storeId'; dd text := new.data ->> 'date'; up boolean := false; me text; l public.logs;
begin
  begin
    if new.gone then return null; end if;
    if tg_op = 'UPDATE' and not old.gone then o := old.data -> 'att'; end if; n := new.data -> 'att'; if n is null or o is not distinct from n then return null; end if;
    foreach k in array private.diff(o, n) loop
      a := coalesce(o -> k, '{}'); b := coalesce(n -> k, '{}');
      if (a - 'fix' - 'note' - 'ot') is distinct from (b - 'fix' - 'note' - 'ot') then up := true; continue; end if;
      if a ->> 'ot' is distinct from b ->> 'ot' then perform private.note('attend', 'overtime', 'done', k, st, 'att/' || new.id || '/' || k, jsonb_build_object('date', dd, 'n', coalesce(nullif(b ->> 'ot', '')::numeric, 0))); end if;
      if a -> 'fix' is not distinct from b -> 'fix' and a -> 'note' is not distinct from b -> 'note' then continue; end if;
      if b ->> 'fix' is not null then perform private.note('attend', 'fixed', 'done', k, st, 'att/' || new.id || '/' || k, jsonb_build_object('date', dd, 'now', b ->> 'fix', 'name', b ->> 'note'));
      elsif a ->> 'fix' is not null then perform private.note('attend', 'auto', 'done', k, st, 'att/' || new.id || '/' || k, jsonb_build_object('date', dd)); end if;
    end loop;
    if up then
      -- One upload touches many days. It is one line, not one for each day.
      perform pg_advisory_xact_lock(hashtext('att/' || st)); me := (select case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end from public.members m where m.user_id = auth.uid());
      select * into l from public.logs x where x.ref = 'att/' || st and x.act = 'uploaded' and x.at > now() - interval '15 minutes' and x.who is not distinct from me order by x.id desc limit 1;
      if found then update public.logs set at = clock_timestamp(), d = l.d || jsonb_build_object('from', least(l.d ->> 'from', dd), 'to', greatest(l.d ->> 'to', dd), 'n', least((l.d ->> 'n')::int + 1, greatest(l.d ->> 'to', dd)::date - least(l.d ->> 'from', dd)::date + 1)) where id = l.id;
      else perform private.note('attend', 'uploaded', 'done', null, st, 'att/' || st, jsonb_build_object('from', dd, 'to', dd, 'n', 1)); end if;
    end if;
  exception when others then raise warning 'activity log: %', sqlerrm; end;
  return null;
end $$;

/* ---------- the clock ----------
   One reminder a day for the store report, in place of one for every shift. The rest is as in 012. */
create or replace function private.remind(n timestamp default (now() at time zone 'Asia/Kolkata')) returns void language plpgsql volatile security definer set search_path = '' as $$
declare cfg jsonb := coalesce((select data from public.docs where coll = 'settings' and id = 'app' and not gone), '{}'); t date := n::date; hh numeric := extract(hour from n) + extract(minute from n) / 60; s record; x record; m record; late numeric; wk date := t - (extract(isodow from t)::int - 1); pd int; due date; mon text; o record; cr int; cp int; ch int; lead uuid[]; yd date;
begin
  -- Hours after the day ends, as in the automatic checks of the app. Never before the incharges were asked, and always on the same day.
  late := least(greatest(coalesce(nullif(cfg -> 'rules' -> 'report' ->> 'v', '')::numeric, 10), 9), 22);
  for s in select id, data d, data ->> 'name' nm from public.docs where coll = 'stores' and not gone and coalesce(data ->> 'active', 'true') <> 'false' loop
    begin
      -- The store report of yesterday did not come. Every shift incharge is asked from 8 in the morning, the manager and the owners when it is late. Only for a store that sends reports.
      yd := t - 1;
      if private.rule_on(cfg, 'report') and hh >= 8 and hh < 23 and (coalesce(s.d ->> 'since', '') = '' or yd >= (s.d ->> 'since')::date)
          and exists (select 1 from public.docs q where q.coll = 'days' and not q.gone and q.data ->> 'storeId' = s.id and q.data ->> 'date' >= (t - 14)::text and coalesce(q.data -> 'shifts' -> '*' ->> 'done', '0') not in ('0', ''))
          and not exists (select 1 from public.docs q where q.coll = 'days' and q.id = s.id || '_' || yd::text and not q.gone and coalesce(q.data -> 'shifts' -> '*' ->> 'done', '0') not in ('0', '')) then
        select array_agg(q.user_id) into lead from public.members q where q.role = 'staff' and not q.must_change and q.store_id = s.id and q.team = 'si';
        perform private.alert(lead, 'staff', 'job', 'repdue', jsonb_build_object('s', '*', 'date', yd), jsonb_build_object('v', 'report', 'date', yd, 'shift', '*'), 'repdue/' || s.id || '/' || yd);
        if hh >= late then
          perform private.alert(private.owners_of(s.id) || private.bosses_of(s.id), 'owner', 'rep', 'replate', jsonb_build_object('s', '*', 'date', yd, 'st', s.nm), jsonb_build_object('v', 'report', 'store', s.id, 'date', yd, 'shift', '*'), 'replate/' || s.id || '/' || yd);
        end if;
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
-- Reminders for the reports of single shifts that are still waiting to go out are taken back.
delete from private.push_out p using public.alerts a where a.id = p.alert and a.kind in ('repdue', 'replate') and a.d ->> 's' <> '*';
commit;
