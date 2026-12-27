-- 018: one owner, several stores, one login.
-- A joining link that is opened by someone who has an owner's login already adds its stores to that login. Before, it asked for a second login with another email.
-- Run after 017, before the join service and the site are published. Nothing is given to anyone by running it, and no data changes.
begin;

-- What a joining link is for, so the page can say it: the names of the stores, or none when it is for every store.
create function public.link_about(h text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('level', coalesce(l.level, 'view'), 'names', (select jsonb_agg(d.data ->> 'name' order by x.n) from unnest(l.stores) with ordinality x(id, n) join public.docs d on d.coll = 'stores' and d.id = x.id and not d.gone))
    from private.links l where l.hash = h and l.role = 'owner' and l.used_at is null and l.expires_at > now()), '{}') $$;

-- Adds what the link gives to the login `u`. It only ever adds: nothing that the owner had is taken away, and a link that adds nothing stays unused.
-- Someone who was removed as an owner and is invited again joins with the login they had. A staff login can never become an owner's.
create function public.link_more(h text, u uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare l private.links; m public.members; lv text; st text[];
begin
  select * into l from private.links where hash = h for update;
  if l.hash is null or l.role <> 'owner' or l.used_at is not null or l.expires_at < now() then return '{"error":"old"}'; end if;
  if l.tries >= 5 then return '{"error":"locked"}'; end if;
  select * into m from public.members where user_id = u for update;
  if m.user_id is null then return public.finish_link(h, u); end if;
  if m.role <> 'owner' then return '{"error":"taken"}'; end if;
  if m.main or m.level = 'full' then return '{"error":"have"}'; end if;
  lv := coalesce(l.level, 'view');
  if lv = 'full' then st := null;
  elsif m.stores is null then return '{"error":"have"}';
  elsif l.stores is null then st := null;
  else
    st := m.stores || array(select x.id from unnest(l.stores) with ordinality x(id, n) where x.id <> all (m.stores) and exists (select 1 from public.docs d where d.coll = 'stores' and d.id = x.id and not d.gone) order by x.n);
    if cardinality(st) = cardinality(m.stores) then return '{"error":"have"}'; end if;
  end if;
  update public.members set level = lv, stores = st where user_id = u;
  update private.links set used_at = now() where hash = h;
  perform private.note('manager', 'owner', 'done', null, case when cardinality(st) = 1 then st[1] end, null, jsonb_build_object('name', (select email from auth.users where id = u), 'type', lv, 'n', cardinality(st)), jsonb_build_object('uid', u));
  return jsonb_build_object('ok', true, 'n', cardinality(st));
end $$;

-- A wrong password for a login that is there already. After five the link stops, so nobody can go on trying with it.
create function public.link_miss(h text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n int;
begin
  update private.links set tries = tries + 1 where hash = h and role = 'owner' and used_at is null returning tries into n;
  return jsonb_build_object('error', case when coalesce(n, 5) >= 5 then 'locked' else 'taken' end);
end $$;

revoke execute on function public.link_about(text), public.link_more(text, uuid), public.link_miss(text) from public, anon, authenticated;
grant execute on function public.link_about(text), public.link_more(text, uuid), public.link_miss(text) to service_role;
commit;
