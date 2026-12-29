-- Los ítems de una mesa cerrada no cambian: ni el anfitrión puede crearlos, editarlos o borrarlos.

create function public.guard_items_open_bill()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  bill_status text;
begin
  if tg_op <> 'INSERT' then
    select status into bill_status from public.bills where id = old.bill_id for share;
    if bill_status = 'closed' then raise exception 'bill closed'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;

  if tg_op = 'INSERT' or new.bill_id is distinct from old.bill_id then
    select status into bill_status from public.bills where id = new.bill_id for share;
    if bill_status = 'closed' then raise exception 'bill closed'; end if;
  end if;
  return new;
end $$;

revoke execute on function public.guard_items_open_bill() from public, anon, authenticated;

create trigger items_guard_open_bill before insert or update or delete on public.items
  for each row execute function public.guard_items_open_bill();
