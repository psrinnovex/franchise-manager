-- The activity log also notes attendance: Zepto's report that was uploaded, and days changed by hand.
-- The marks are kept inside the record of the day, so there is no new table and the same people may read and write them as before.
begin;
create function private.note_att() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; k text; a jsonb; b jsonb; st text := new.data ->> 'storeId'; dd text := new.data ->> 'date'; up boolean := false; me text; l public.logs;
begin
  begin
    if new.gone then return null; end if;
    if tg_op = 'UPDATE' and not old.gone then o := old.data -> 'att'; end if; n := new.data -> 'att'; if n is null or o is not distinct from n then return null; end if;
    foreach k in array private.diff(o, n) loop
      a := coalesce(o -> k, '{}'); b := coalesce(n -> k, '{}');
      if (a - 'fix' - 'note') is distinct from (b - 'fix' - 'note') then up := true;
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
create trigger note_att after insert or update on public.docs for each row when (new.coll = 'days') execute function private.note_att();
revoke execute on function private.note_att() from public, anon, authenticated;
commit;
