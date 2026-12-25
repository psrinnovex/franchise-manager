-- An owner can delete an invoice for good, also one that was sent or cancelled, together with Zepto's bill.
-- A sent invoice still cannot be changed. It goes only when the deletion names its number, {"drop": "<number>"}, so a plain delete or a mistake in an app never takes one away.
-- The activity log keeps its number, month and amount. Safe to run again.
create or replace function private.keep_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.gone then return new; end if;
  if old.data ->> 'sent' is not null and new.gone then
    if coalesce(new.data ->> 'drop', '') <> coalesce(old.data ->> 'no', '?') then raise exception 'A sent invoice is deleted only by its number' using errcode = '42501'; end if;
    return new;
  end if;
  if old.data ->> 'sent' is not null and ((new.data - 'void' - 'why') is distinct from (old.data - 'void' - 'why') or (old.data ->> 'void' is not null and new.data ->> 'void' is null)) then raise exception 'A sent invoice cannot be changed' using errcode = '42501'; end if;
  if not new.gone and (new.data ->> 'month', new.data ->> 'storeId') is distinct from (old.data ->> 'month', old.data ->> 'storeId') then raise exception 'This invoice number is used' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke execute on function private.keep_invoice() from public, anon, authenticated;
