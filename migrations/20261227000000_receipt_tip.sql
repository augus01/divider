-- Propina por boleta: 0 si no corresponde o ya viene incluida en el total.
alter table public.receipts add column tip_pct integer not null default 0 check (tip_pct between 0 and 100);

-- Las mesas cerradas conservan la propina con que se cerraron; en las abiertas se deduce de lo leído.
update public.receipts r
  set tip_pct = case
    when b.status = 'closed' then b.tip_pct
    when r.raw_parse ->> 'tip_suggested' ~ '[1-9]' and r.total = r.subtotal + r.discount_total then 10
    else 0
  end
  from public.bills b where b.id = r.bill_id;

create function public.set_receipt_tip(p_receipt_id uuid, p_tip_pct integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_bill public.bills;
begin
  select b.* into current_bill from public.bills b
    join public.receipts r on r.bill_id = b.id
    where r.id = p_receipt_id and b.host_id = auth.uid() for no key update of b;
  if not found then raise exception 'not host'; end if;
  if current_bill.status = 'closed' then raise exception 'bill closed'; end if;

  update public.receipts set tip_pct = p_tip_pct where id = p_receipt_id;
end $$;

revoke execute on function public.set_receipt_tip(uuid, integer) from public, anon;
grant execute on function public.set_receipt_tip(uuid, integer) to authenticated;

-- Igual que antes, más tip_pct.
create or replace function public.replace_receipt(
  p_bill_id uuid, p_items jsonb, p_receipt jsonb, p_confirmed_item_ids uuid[] default '{}', p_receipt_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_bill public.bills;
  target_id uuid;
  target_bill_id uuid;
  new_currency text;
  retained_ids uuid[];
  unconfirmed_ids uuid[];
begin
  -- The claim guard takes FOR SHARE on this bill before changing claims.
  select * into current_bill from public.bills
    where id = p_bill_id and host_id = auth.uid() for no key update;
  if not found then raise exception 'not host'; end if;
  if current_bill.status = 'closed' then raise exception 'bill closed'; end if;
  if coalesce(p_receipt ->> 'status', '') not in ('review', 'open') then
    raise exception 'invalid receipt status';
  end if;

  if p_receipt_id is null then
    select id into target_id from public.receipts where bill_id = p_bill_id order by created_at, id limit 1;
  else
    select id, bill_id into target_id, target_bill_id from public.receipts where id = p_receipt_id;
    if target_id is not null and target_bill_id <> p_bill_id then raise exception 'invalid receipt id'; end if;
  end if;
  if target_id is null then
    insert into public.receipts (id, bill_id) values (coalesce(p_receipt_id, gen_random_uuid()), p_bill_id)
      returning id into target_id;
  end if;

  new_currency := coalesce(p_receipt ->> 'currency', current_bill.currency);
  if new_currency <> current_bill.currency then
    if exists (select 1 from public.receipts where bill_id = p_bill_id and id <> target_id) then
      raise exception 'La boleta está en % y la salida en %', new_currency, current_bill.currency;
    end if;
    update public.bills set currency = new_currency where id = p_bill_id;
  end if;

  select array(select id from pg_catalog.jsonb_to_recordset(p_items) as r(id uuid) where id is not null)
    into retained_ids;
  if cardinality(retained_ids) <> (
    select count(*) from public.items where receipt_id = target_id and id = any(retained_ids)
  ) then
    raise exception 'invalid receipt item ids';
  end if;

  -- Lock removed items against new foreign-key references before checking claims.
  perform 1 from public.items where receipt_id = target_id and not (id = any(retained_ids)) for update;
  select array(
    select i.id from public.items i
    where i.receipt_id = target_id and not (i.id = any(retained_ids))
      and not (i.id = any(array_remove(coalesce(p_confirmed_item_ids, '{}'), null)))
      and exists (select 1 from public.claims c where c.item_id = i.id)
    order by i.position, i.id
  ) into unconfirmed_ids;
  if cardinality(unconfirmed_ids) > 0 then
    raise sqlstate 'PT409' using message = 'receipt claims require confirmation',
      detail = to_json(unconfirmed_ids)::text;
  end if;

  delete from public.items where receipt_id = target_id and not (id = any(retained_ids));

  update public.items i
    set kind = r.kind, name = r.name, qty = r.qty, unit_price = r.unit_price,
        line_total = r.line_total, position = r.position
    from pg_catalog.jsonb_to_recordset(p_items)
      as r(id uuid, kind text, name text, qty integer, unit_price integer, line_total integer, position integer)
    where i.receipt_id = target_id and i.id = r.id;

  insert into public.items (bill_id, receipt_id, kind, name, qty, unit_price, line_total, position)
    select p_bill_id, target_id, kind, name, qty, unit_price, line_total, position
    from pg_catalog.jsonb_to_recordset(p_items)
      as r(id uuid, kind text, name text, qty integer, unit_price integer, line_total integer, position integer)
    where id is null;

  update public.receipts r
  set status = p_receipt ->> 'status',
      split_mode = coalesce(p_receipt ->> 'split_mode', r.split_mode),
      tip_pct = coalesce((p_receipt ->> 'tip_pct')::integer, r.tip_pct),
      merchant = p_receipt ->> 'merchant',
      subtotal = (p_receipt ->> 'subtotal')::integer,
      discount_total = (p_receipt ->> 'discount_total')::integer,
      total = (p_receipt ->> 'total')::integer,
      parse_ok = case when p_receipt ? 'parse_ok' then (p_receipt ->> 'parse_ok')::boolean else r.parse_ok end,
      raw_parse = case when p_receipt ? 'raw_parse' then p_receipt -> 'raw_parse' else r.raw_parse end
  where r.id = target_id;

  perform public.sync_bill_receipts(p_bill_id);
end;
$$;
