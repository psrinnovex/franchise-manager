-- The activity log: what happened in both apps, who did it and when. The database writes it by itself whenever a record changes.
-- Only the owners can read it, and nobody can add, change or remove a line from an app.
begin;
create table public.logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  day date not null default ((clock_timestamp() at time zone 'Asia/Kolkata')::date),
  app text not null check (app in ('owner', 'staff')),
  kind text not null, act text not null, status text not null default 'done',
  who text, who_name text, role text,
  about text, about_name text, store_id text,
  ref text, d jsonb not null default '{}'
);
create index logs_day on public.logs (day desc, id desc);
create index logs_store on public.logs (store_id, day desc);
create index logs_who on public.logs (who, day desc);
create index logs_about on public.logs (about, day desc);
create index logs_ref on public.logs (ref) where status = 'waiting';
alter table public.logs enable row level security;
revoke all on public.logs from anon, authenticated, public;
grant select on public.logs to authenticated;
create policy "owners read" on public.logs for select to authenticated using ((select private.is_owner()));

-- The names of the parts that are different between two records.
create function private.diff(a jsonb, b jsonb) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(k order by k), '{}') from (select jsonb_object_keys(coalesce(a, '{}')) union select jsonb_object_keys(coalesce(b, '{}'))) x (k) where coalesce(a, '{}') -> k is distinct from coalesce(b, '{}') -> k $$;
-- Writes one line. The person is the one logged in; for work done by the service it is the one named in `by`.
create function private.note(kind text, act text, status text, about text, store text, ref text, d jsonb, by jsonb default null, via text default null) returns void language plpgsql volatile security definer set search_path = '' as $$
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
    values (coalesce(via, case when r in ('owner', 'manager') then 'owner' when r = 'app' then 'owner' else 'staff' end), kind, act, status, w, n, r, about, s ->> 'name', coalesce(nullif(store, ''), s ->> 'storeId', p ->> 'storeId'), ref, jsonb_strip_nulls(coalesce(d, '{}')));
end $$;

create function private.note_docs() returns trigger language plpgsql security definer set search_path = '' as $$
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
      ks := private.diff(o -> 'checks', n -> 'checks');
      if cardinality(ks) > 0 then
        b := n -> 'checks' -> ks[1]; select count(*) into i from jsonb_each(coalesce(n -> 'checks', '{}')) e where e.value ->> 'v' is not null; x := jsonb_build_object('date', n ->> 'date', 'n', i);
        -- Ticks made one after another are one line, not twelve.
        update public.logs set at = clock_timestamp(), d = d || x where id = (select l.id from public.logs l where l.ref = r || '/checks' and l.kind = 'checklist' and l.at > now() - interval '3 hours' and l.who is not distinct from coalesce((select case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end from public.members m where m.user_id = auth.uid()), b ->> 'by') order by l.id desc limit 1);
        if not found then perform private.note('checklist', 'ticked', 'done', null, st, r || '/checks', x, jsonb_build_object('id', b ->> 'by', 'name', b ->> 'who'), case when auth.uid() is null then 'staff' end); end if;
      end if;
    elsif c = 'staff' then
      ks := array_remove(ks, 'ts'); if cardinality(ks) = 0 then return null; end if;
      if act = 'changed' and o ->> 'active' is distinct from n ->> 'active' then act := case when n ->> 'active' = 'false' then 'left' else 'back' end; elsif act = 'changed' and ks = array['docs'] then act := 'papers'; end if;
      perform private.note('staff', act, case act when 'left' then 'removed' else 'done' end, new.id, st, r, jsonb_build_object('keys', case when act = 'changed' then to_jsonb(ks) end, 'was', case when act = 'changed' and 'shift' = any (ks) then o ->> 'shift' end, 'now', case when act = 'changed' and 'shift' = any (ks) then n ->> 'shift' end));
    elsif c = 'pay' then perform private.note('salary', act, 'done', new.id, null, r, jsonb_build_object('was', o -> 'amount', 'now', n -> 'amount', 'from', nullif(n ->> 'from', ''), 'keys', case when act = 'changed' then to_jsonb(array_remove(array_remove(ks, 'hist'), 'from')) end));
    elsif c = 'ids' then
      ks := (select coalesce(array_agg(y), '{}') from unnest(ks) y where y not in ('at', 'by', 'byName', 'checked'));
      update public.logs set status = 'checked' where ref = r and status = 'waiting';
      if n is not null and cardinality(ks) = 0 then if (n ->> 'checked')::boolean then perform private.note('bank', 'checked', 'checked', new.id, null, r, '{}'); end if;
      else perform private.note('bank', act, case when n is null then 'removed' when (n ->> 'checked')::boolean is false then 'waiting' else 'done' end, new.id, null, r, jsonb_build_object('keys', to_jsonb(ks))); end if;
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
create function private.by_file(f jsonb) returns jsonb language sql immutable set search_path = '' as $$ select case when f ->> 'uid' is not null then jsonb_build_object('uid', f ->> 'uid') when f ->> 'who' = 'owner' then jsonb_build_object('name', 'Owner') else jsonb_build_object('id', f ->> 'who', 'name', f ->> 'by') end $$;
create trigger note after insert or update on public.docs for each row when (new.coll <> 'handled') execute function private.note_docs();

create function private.note_shared() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb := new.data; k text := new.data ->> 'kind'; q jsonb := new.data -> 'data'; r text := new.coll || '/' || new.id; s text := new.data ->> 'staffId';
begin
  begin
    if tg_op = 'UPDATE' and not old.gone then o := old.data; end if;
    if new.coll = 'notices' then
      if new.gone and o is not null then perform private.note('message', 'removed', 'removed', o -> 'to' ->> 'staffId', o -> 'to' ->> 'storeId', r, jsonb_build_object('name', o ->> 'title'));
      elsif o is null and not new.gone and n ->> 'auto' is null then perform private.note('message', 'sent', 'done', nullif(n -> 'to' ->> 'staffId', ''), n -> 'to' ->> 'storeId', r, jsonb_build_object('name', n ->> 'title', 'team', nullif(n -> 'to' ->> 'team', ''), 'shift', nullif(n -> 'to' ->> 'shift', ''))); end if;
    elsif new.coll = 'policy' then
      if o ->> 'v' is distinct from n ->> 'v' then perform private.note('rules', 'sent', 'done', null, null, r, '{}'); elsif o is distinct from n then perform private.note('rules', 'changed', 'draft', null, null, r, '{}'); end if;
    elsif new.coll = 'replies' then
      if o is null then
        if k = 'letter' then update public.logs set status = 'accepted' where ref = 'letters/' || s and status = 'waiting'; perform private.note('letter', case when q ->> 'paper' = 'true' then 'signed' else 'accepted' end, 'accepted', s, null, r, '{}', null, case when q ->> 'paper' = 'true' then 'owner' else 'staff' end);
        elsif k = 'request' then perform private.note('request', 'asked', 'waiting', s, null, r, jsonb_build_object('type', q ->> 'type', 'from', q ->> 'from', 'to', q ->> 'to', 'amount', q -> 'amount'), null, 'staff');
        else perform private.note(case k when 'rules' then 'rules' when 'side' then 'warning' else 'message' end, case k when 'rules' then 'agreed' when 'side' then 'replied' else 'read' end, case k when 'rules' then 'accepted' else 'done' end, s, null, r, jsonb_build_object('name', case when k = 'read' then (select data ->> 'title' from public.shared where coll = 'notices' and id = n ->> 'ref') end), null, 'staff'); end if;
      elsif n ->> 'status' is distinct from o ->> 'status' then
        update public.logs set status = case n ->> 'status' when 'yes' then 'approved' else 'refused' end where ref = r and kind = 'request' and act = 'asked';
        perform private.note('request', case n ->> 'status' when 'yes' then 'approved' else 'refused' end, case n ->> 'status' when 'yes' then 'approved' else 'refused' end, s, null, null, jsonb_build_object('type', q ->> 'type', 'from', q ->> 'from', 'to', q ->> 'to', 'amount', q -> 'amount'));
      end if;
    end if;
  exception when others then raise warning 'activity log: %', sqlerrm; end;
  return null;
end $$;
create trigger note after insert or update on public.shared for each row when (new.coll <> 'feed') execute function private.note_shared();

-- Logins: a first password replaced by the person's own, a login stopped, a new owner.
create function private.note_members() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_op = 'INSERT' then if new.role = 'owner' then perform private.note('login', 'joined', 'done', null, null, null, '{}', jsonb_build_object('uid', new.user_id)); end if;
    elsif tg_op = 'UPDATE' then if old.must_change and not new.must_change then perform private.note('login', 'joined', 'done', new.staff_id, new.store_id, null, '{}', jsonb_build_object('id', new.staff_id), 'staff'); end if;
    elsif auth.uid() is not null and old.staff_id is not null then perform private.note('login', 'stopped', 'removed', old.staff_id, old.store_id, null, '{}'); end if;
  exception when others then raise warning 'activity log: %', sqlerrm; end;
  return null;
end $$;
create trigger note after insert or update or delete on public.members for each row execute function private.note_members();

-- The apps say when they are opened, logged in to or logged out of. Opening again within 30 minutes is not a new line.
create function private.seen(a text, what text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare m public.members; w text;
begin
  select * into m from public.members where user_id = (select auth.uid()) and not must_change;
  if m.user_id is null or a not in ('owner', 'staff') or what not in ('in', 'open', 'out') then return; end if;
  w := case m.role when 'owner' then 'owner:' || m.user_id else m.staff_id end;
  if exists (select 1 from public.logs where who = w and app = a and kind = 'login' and (act = what or (what = 'open' and act = 'in')) and at > now() - case what when 'open' then interval '30 minutes' else interval '10 seconds' end) then return; end if;
  if (select count(*) from public.logs where who = w and kind = 'login' and at > now() - interval '1 hour') >= 30 then return; end if;
  perform private.note('login', what, 'done', null, m.store_id, null, '{}', null, a);
end $$;
create function public.seen(a text, what text) returns void language sql volatile security invoker set search_path = '' as $$ select private.seen(a, what) $$;
-- Used only by the service, which knows who asked.
create function public.log_add(u uuid, k text, a text, person text, x jsonb) returns void language sql volatile security definer set search_path = '' as $$ select private.note(k, a, 'done', person, null, null, x, jsonb_build_object('uid', u)) $$;

-- The same proof steps as before. They now also say who removed a file, and clearing old files is one line in the log.
create or replace function public.proof_save(store text, day text, slot text, item jsonb, remove boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || day; d jsonb; l jsonb;
begin
  perform set_config('app.by', case when remove then (item - 'p')::text else '' end, true); perform set_config('app.quiet', case when item ->> 'quiet' = '1' then '1' else '' end, true);
  insert into public.docs (coll, id, data) values ('days', k, jsonb_build_object('storeId', store, 'date', day)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'date', day) else data end into d from public.docs where coll = 'days' and id = k for update;
  select coalesce(jsonb_agg(x order by n), '[]') into l from jsonb_array_elements(coalesce(d -> 'proof' -> slot, '[]')) with ordinality t (x, n) where x ->> 'p' <> item ->> 'p';
  if not remove then if jsonb_array_length(l) >= 12 then return '{"error":"many"}'; end if; l := l || jsonb_build_array(item); end if;
  update public.docs set data = d || jsonb_build_object('proof', coalesce(d -> 'proof', '{}') || jsonb_build_object(slot, l)), gone = false where coll = 'days' and id = k;
  return jsonb_build_object('ok', true, 'list', l);
end $$;

revoke execute on function private.diff(jsonb, jsonb), private.note(text, text, text, text, text, text, jsonb, jsonb, text), private.note_docs(), private.note_shared(), private.note_members(), private.by_file(jsonb), private.seen(text, text), public.seen(text, text), public.log_add(uuid, text, text, text, jsonb), public.proof_save(text, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.seen(text, text), private.seen(text, text) to authenticated;
grant execute on function public.log_add(uuid, text, text, text, jsonb), public.proof_save(text, text, text, jsonb, boolean) to service_role;
commit;
