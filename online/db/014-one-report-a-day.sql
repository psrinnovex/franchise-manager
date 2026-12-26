-- One report a day for the whole store, in place of a report of every shift.
begin;

-- Used only by the service. Saves the report of the day on top of the one it was checked against: "was" is that report, or null when there was none.
-- When someone else saved in the same moment, nothing is written and the service checks it again. So nobody's numbers get lost.
create or replace function public.day_save(store text, day text, was jsonb, part jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || day; cur jsonb; d jsonb;
begin
  insert into public.docs (coll, id, data) values ('days', k, jsonb_build_object('storeId', store, 'date', day)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'date', day) else data end into d from public.docs where coll = 'days' and id = k for update;
  cur := d -> 'shifts' -> '*'; if coalesce(cur ->> 'done', '') in ('', '0') then cur := null; end if;
  if cur is distinct from nullif(was, 'null') then return '{"error":"again"}'; end if;
  update public.docs set data = d || jsonb_build_object('shifts', coalesce(d -> 'shifts', '{}') || jsonb_build_object('*', part)), gone = false where coll = 'days' and id = k;
  return '{"ok":true}';
end $$;
revoke execute on function public.day_save(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.day_save(text, text, jsonb, jsonb) to service_role;

-- The reminders, as before. Only the report that did not come is now the one of yesterday.
create or replace function private.remind(n timestamp default (now() at time zone 'Asia/Kolkata')) returns void language plpgsql volatile security definer set search_path = '' as $$
declare cfg jsonb := coalesce((select data from public.docs where coll = 'settings' and id = 'app' and not gone), '{}'); t date := n::date; hh numeric := extract(hour from n) + extract(minute from n) / 60; s record; x record; m record; wk date := t - (extract(isodow from t)::int - 1); pd int; due date; mon text; o record; cr int; cp int; ch int; lead uuid[];
begin
  for s in select id, data d, data ->> 'name' nm from public.docs where coll = 'stores' and not gone and coalesce(data ->> 'active', 'true') <> 'false' loop
    begin
      -- The report of yesterday that did not come. The incharges are asked at 10 in the morning, the manager and the owners at 2 in the afternoon. Only for a store that sends reports.
      if private.rule_on(cfg, 'report') and hh >= 10 and hh < 21 and (coalesce(s.d ->> 'since', '') = '' or t - 1 >= (s.d ->> 'since')::date)
          and exists (select 1 from public.docs q where q.coll = 'days' and not q.gone and q.data ->> 'storeId' = s.id and q.data ->> 'date' >= (t - 14)::text and coalesce(q.data -> 'shifts' -> '*' ->> 'done', '0') not in ('0', ''))
          and not exists (select 1 from public.docs q where q.coll = 'days' and q.id = s.id || '_' || (t - 1)::text and not q.gone and coalesce(q.data -> 'shifts' -> '*' ->> 'done', '0') not in ('0', '')) then
        select array_agg(q.user_id) into lead from public.members q where q.role = 'staff' and not q.must_change and q.store_id = s.id and q.team = 'si';
        perform private.alert(lead, 'staff', 'job', 'repdue', jsonb_build_object('s', '*', 'date', t - 1), jsonb_build_object('v', 'report', 'date', t - 1, 'shift', '*'), 'repdue/' || s.id || '/' || (t - 1));
        if hh >= 14 then perform private.alert(private.owners_of(s.id) || private.bosses_of(s.id), 'owner', 'rep', 'replate', jsonb_build_object('s', '*', 'date', t - 1, 'st', s.nm), jsonb_build_object('v', 'report', 'store', s.id, 'date', t - 1, 'shift', '*'), 'replate/' || s.id || '/' || (t - 1)); end if;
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

-- The activity log of attendance, as before. Overtime and a safety breach typed by hand are lines of their own, not an uploaded report.
create or replace function private.note_att() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; k text; a jsonb; b jsonb; st text := new.data ->> 'storeId'; dd text := new.data ->> 'date'; up boolean := false; me text; l public.logs;
begin
  begin
    if new.gone then return null; end if;
    if tg_op = 'UPDATE' and not old.gone then o := old.data -> 'att'; end if; n := new.data -> 'att'; if n is null or o is not distinct from n then return null; end if;
    foreach k in array private.diff(o, n) loop
      a := coalesce(o -> k, '{}'); b := coalesce(n -> k, '{}');
      -- Overtime and a safety breach are typed by hand, for one person and one day.
      if (a - 'fix' - 'note' - 'ot' - 'breach') is not distinct from (b - 'fix' - 'note' - 'ot' - 'breach') then
        if (a -> 'ot') is distinct from (b -> 'ot') or (a -> 'breach') is distinct from (b -> 'breach') then perform private.note('attend', 'extra', 'done', k, st, 'att/' || new.id || '/' || k, jsonb_strip_nulls(jsonb_build_object('date', dd, 'ot', b -> 'ot', 'breach', b -> 'breach'))); end if;
      end if;
      if (a - 'fix' - 'note' - 'ot' - 'breach') is distinct from (b - 'fix' - 'note' - 'ot' - 'breach') then up := true;
      elsif (a ->> 'fix') is not distinct from (b ->> 'fix') and (a ->> 'note') is not distinct from (b ->> 'note') then null;
      elsif b ->> 'fix' is not null then perform private.note('attend', 'fixed', 'done', k, st, 'att/' || new.id || '/' || k, jsonb_build_object('date', dd, 'now', b ->> 'fix', 'name', b ->> 'note'));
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
commit;
