-- 016: nobody whose salary Zepto pays is told that their salary from us is ready or paid.
-- Run after 015. Only one function is replaced, private.alert_log from 012. Nothing is deleted, and no data changes.
begin;

/* An incharge on Zepto's payroll gets the weekly incentives from us, a manager nothing. So when a month is closed they get no
   "Your salary is ready", and money given to them is told as a prize, not as a salary. The rest is as it was in 012. */
create or replace function private.alert_log() returns trigger language plpgsql security definer set search_path = '' as $$
declare z boolean; l public.logs := new; me uuid; o uuid[]; b uuid[]; p uuid[]; st text := new.store_id; sn text; w jsonb; day text := to_char(new.at at time zone 'Asia/Kolkata', 'YYYYMMDD');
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
      elsif l.kind = 'salary' and l.act in ('given', 'paid') then
        -- From us it is a salary only when we pay one. The list of a closed month says who paid it, otherwise the person's own record does.
        z := coalesce((select coalesce(r ->> 'zepto', '') = '1' from public.docs c, jsonb_array_elements(coalesce(c.data -> 'rows', '[]')) r where c.coll = 'closed' and c.id = st || '_' || (l.d ->> 'month') and not c.gone and r ->> 'id' = l.about limit 1),
          (select data ->> 'roll' = 'zepto' and coalesce(data ->> 'rollFrom', '') <= coalesce(l.d ->> 'month', '') || '-01' from public.docs where coll = 'staff' and id = l.about), false);
        if z then perform private.alert(p, 'staff', 'pay', 'prize', '{}', '{"v": "pay"}', 'prizepay/' || coalesce(l.d ->> 'month', '') || '/' || day, false, me);
        else perform private.alert(p, 'staff', 'pay', 'paid', jsonb_build_object('m', l.d ->> 'month'), '{"v": "pay"}', 'paid/' || coalesce(l.d ->> 'month', '') || '/' || day, false, me); end if;
      elsif l.kind = 'prize' and l.act = 'paid' then perform private.alert(p, 'staff', 'pay', 'prize', '{}', '{"v": "score"}', 'prize/' || coalesce(l.d ->> 'week', ''), false, me);
      elsif l.kind = 'report' and l.act = 'checked' then perform private.alert(p, 'staff', 'job', 'repok', jsonb_build_object('s', l.d ->> 'shift', 'date', l.d ->> 'date'), jsonb_build_object('v', 'report', 'date', l.d ->> 'date', 'shift', l.d ->> 'shift'), null, false, me);
      elsif l.kind = 'staff' and l.act = 'changed' and l.d ->> 'now' is not null and l.d ->> 'was' is distinct from l.d ->> 'now' then perform private.alert(p, 'staff', 'ros', 'shift', jsonb_build_object('s', l.d ->> 'now'), '{"v": "roster"}', null, false, me);
      end if;
    end if;

    -- many people at once
    if l.kind = 'rules' and l.act = 'sent' then
      perform private.alert((select array_agg(user_id) from public.members where role = 'staff' and not must_change), 'staff', 'msg', 'rules', '{}', '{"v": "rules"}', null, false, me);
    elsif l.kind = 'salary' and l.act = 'closed' then
      -- Not to someone whose salary Zepto paid for the whole month: there is no salary from us to look at.
      select data into w from public.docs where coll || '/' || id = l.ref and coll = 'closed' and not gone;
      perform private.alert((select array_agg(m.user_id) from public.members m where m.role = 'staff' and not m.must_change and m.staff_id in (select r ->> 'id' from jsonb_array_elements(coalesce(w -> 'rows', '[]')) r where coalesce(r ->> 'zepto', '') <> '1')), 'staff', 'pay', 'slip', jsonb_build_object('m', l.d ->> 'month'), '{"v": "pay"}', 'slip/' || (l.d ->> 'month'), false, me);
    end if;
  exception when others then raise warning 'alerts: %', sqlerrm; end;   -- an alert never stops a save
  return null;
end $$;

commit;
