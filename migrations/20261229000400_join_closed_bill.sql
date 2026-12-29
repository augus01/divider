-- Quien entra con el código a una salida cerrada ve su resumen. Queda como integrante sin monto:
-- la cuenta guardada no cambia y los gastos siguen bloqueados por el estado de la salida.

create or replace function public.join_bill(bill_code text, member_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  bid uuid;
  bill_status text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id, status into bid, bill_status from public.bills
    where code = upper(bill_code) and status in ('review', 'open', 'closed');
  if bid is null then raise exception 'bill not found'; end if;
  if bill_status = 'closed' then
    insert into public.bill_members (bill_id, user_id, name, amount_due) values (bid, auth.uid(), member_name, 0)
    on conflict (bill_id, user_id) do nothing;
  else
    insert into public.bill_members (bill_id, user_id, name) values (bid, auth.uid(), member_name)
    on conflict (bill_id, user_id) do update set name = excluded.name;
  end if;
  return bid;
end $$;
