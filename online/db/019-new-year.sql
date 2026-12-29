-- The New Year gift: the character who brings it. A girl gets Chinni and a boy gets Rocky.
-- The Staff app asks for one letter, and only about the person who is logged in: F, M, or nothing when the record does not say. Then the person chooses.
-- Run after 018. No data changes, and the app works without it: everyone chooses then.
begin;
create function public.my_sex() returns text language sql stable security definer set search_path = '' as $$
  select case when d.data ->> 'gender' in ('F', 'M') then d.data ->> 'gender' end from public.members m join public.docs d on d.coll = 'staff' and d.id = m.staff_id and not d.gone where m.user_id = (select auth.uid()) and m.role = 'staff' $$;
revoke execute on function public.my_sex() from public, anon;
grant execute on function public.my_sex() to authenticated;
commit;
