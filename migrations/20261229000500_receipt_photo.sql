-- Foto con la que se leyó cada boleta. La guarda el servidor al leerla; la ve cualquier miembro de la salida.
alter table public.receipts add column photo_path text;

-- Sin `p_receipt_id`, la primera boleta de la salida, igual que `replace_receipt`.
create function public.set_receipt_photo(p_bill_id uuid, p_receipt_id uuid, p_photo_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_bill public.bills;
  target_id uuid;
begin
  select * into current_bill from public.bills
    where id = p_bill_id and host_id = auth.uid() for no key update;
  if not found then raise exception 'not host'; end if;
  if current_bill.status = 'closed' then raise exception 'bill closed'; end if;
  if p_photo_path is null or left(p_photo_path, 46) <> 'receipts/' || p_bill_id::text || '/' then
    raise exception 'invalid photo path';
  end if;

  if p_receipt_id is null then
    select id into target_id from public.receipts where bill_id = p_bill_id order by created_at, id limit 1;
  else
    select id into target_id from public.receipts where id = p_receipt_id and bill_id = p_bill_id;
  end if;
  if target_id is null then raise exception 'receipt not found'; end if;

  update public.receipts set photo_path = p_photo_path where id = target_id;
end $$;

revoke execute on function public.set_receipt_photo(uuid, uuid, text) from public, anon;
grant execute on function public.set_receipt_photo(uuid, uuid, text) to authenticated;
