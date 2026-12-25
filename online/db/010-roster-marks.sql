-- The uploaded roster also says who was present, absent or on leave. `m` in a roster: {person: {date: {a: mark, t: when}}}.
-- part: shifts and weekly offs, as before. marks: {person: {date: P, H, A, L, O, or null to clear}}. codes: {person: Zepto ID}, only for someone without one.
-- A person is told about new shifts, not about marks: `t` changes only with the shifts.
begin;
create function public.roster_save(u uuid, store text, week text, part jsonb, marks jsonb, codes jsonb, via text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare k text := store || '_' || week; d jsonb; o jsonb; mk jsonb; old jsonb; p text; v jsonb; x text; a text; n int := 0; nm int := 0; nc int := 0; ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint; m public.members; t jsonb;
begin
  perform set_config('app.quiet', '1', true);
  insert into public.docs (coll, id, data) values ('rosters', k, jsonb_build_object('storeId', store, 'week', week)) on conflict (coll, id) do nothing;
  select case when gone then jsonb_build_object('storeId', store, 'week', week) else data end into d from public.docs where coll = 'rosters' and id = k for update;
  o := coalesce(d -> 'p', '{}'); t := coalesce(d -> 't', '{}'); mk := coalesce(d -> 'm', '{}');
  for p, v in select * from jsonb_each(coalesce(part, '{}')) loop
    v := jsonb_strip_nulls(private.deep(coalesce(o -> p, '{}'), v));
    if v is distinct from coalesce(o -> p, '{}') then n := n + 1; t := t || jsonb_build_object(p, ts); end if;
    if v = '{}' then o := o - p; else o := o || jsonb_build_object(p, v); end if;
  end loop;
  for p, v in select * from jsonb_each(coalesce(marks, '{}')) loop
    old := coalesce(mk -> p, '{}');
    for x, a in select * from jsonb_each_text(v) loop
      if a is null then if old ? x then old := old - x; nm := nm + 1; end if;
      elsif old -> x ->> 'a' is distinct from a then old := old || jsonb_build_object(x, jsonb_build_object('a', a, 't', ts)); nm := nm + 1; end if;
    end loop;
    if old = '{}' then mk := mk - p; else mk := mk || jsonb_build_object(p, old); end if;
  end loop;
  for p, a in select * from jsonb_each_text(coalesce(codes, '{}')) loop
    update public.docs s set data = s.data || jsonb_build_object('code', a) where s.coll = 'staff' and s.id = p and not s.gone and s.data ->> 'storeId' = store and coalesce(s.data ->> 'code', '') = ''
      and not exists (select 1 from public.docs z where z.coll = 'staff' and not z.gone and z.data ->> 'code' = a);
    if found then nc := nc + 1; end if;
  end loop;
  if n = 0 and nm = 0 then
    if o = '{}' and mk = '{}' then delete from public.docs where coll = 'rosters' and id = k and data = jsonb_build_object('storeId', store, 'week', week); end if;
    perform set_config('app.quiet', '', true); return jsonb_build_object('ok', true, 'n', 0, 'm', 0, 'c', nc);
  end if;
  select * into m from public.members where user_id = u;
  update public.docs set gone = false, data = d || jsonb_build_object('p', o, 't', t, 'm', mk, 'at', ts, 'by', jsonb_build_object('id', m.staff_id, 'name', case when m.role = 'owner' then 'Owner' else (select data ->> 'name' from public.docs where coll = 'staff' and id = m.staff_id) end)) where coll = 'rosters' and id = k;
  perform set_config('app.quiet', '', true);
  perform private.note('roster', 'saved', 'done', null, store, null, jsonb_build_object('week', week, 'n', n, 'm', nm), jsonb_build_object('uid', u), via);
  return jsonb_build_object('ok', true, 'n', n, 'm', nm, 'c', nc);
end $$;
revoke all on function public.roster_save(uuid, text, text, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.roster_save(uuid, text, text, jsonb, jsonb, jsonb, text) to service_role;
commit;
