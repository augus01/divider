-- Propina exacta por boleta: cuando existe, manda sobre tip_pct (p. ej. propina sugerida impresa sobre subtotal previo a descuento).
alter table public.receipts
  add column tip_amount integer check (tip_amount is null or (tip_amount >= 0 and tip_amount <= 100000000));

drop function public.set_receipt_tip(uuid, integer);

create function public.set_receipt_tip(p_receipt_id uuid, p_tip_pct integer, p_tip_amount integer default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_bill public.bills;
begin
  select b.* into current_bill from public.bills b
    join public.receipts r on r.bill_id = b.id
    where r.id = p_receipt_id and b.host_id = auth.uid() for no key update of b;
  if not found then raise exception 'not host'; end if;
  if current_bill.status = 'closed' then raise exception 'bill closed'; end if;

  if p_tip_amount is not null then
    update public.receipts set tip_pct = 0, tip_amount = p_tip_amount where id = p_receipt_id;
  else
    update public.receipts set tip_pct = p_tip_pct, tip_amount = null where id = p_receipt_id;
  end if;
end $$;

revoke execute on function public.set_receipt_tip(uuid, integer, integer) from public, anon;
grant execute on function public.set_receipt_tip(uuid, integer, integer) to authenticated;

-- Igual que antes, más tip_amount.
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
      tip_amount = case when p_receipt ? 'tip_amount' then (p_receipt ->> 'tip_amount')::integer else r.tip_amount end,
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

-- Mismo reparto que settleUp: considera tip_amount exacto cuando existe.
create or replace function private.expected_transfers(b uuid)
returns table (debtor text, payee text) language sql stable set search_path = '' as $$
  with amounts as (
    select m.user_id, coalesce(m.amount_due, 0) as due
    from public.bill_members m where m.bill_id = b
  ), weights as (
    select r.id, r.created_at, coalesce(r.paid_by, x.host_id) as payer,
           coalesce(r.total, 0) + coalesce(r.tip_amount, floor(coalesce(r.total, 0)::numeric * r.tip_pct / 100 + 0.5)) as weight
    from public.receipts r join public.bills x on x.id = r.bill_id
    where r.bill_id = b and r.status = 'open'
  ), quotas as (
    select *, (select sum(due) from amounts)::double precision * weight::double precision
                  / sum(weight) over ()::double precision as quota
    from weights where (select sum(weight) from weights) > 0
  ), contributions as (
    select payer, sum(floor(quota)::bigint +
      case when remainder_rank <= (select sum(due) from amounts) - base_total then 1 else 0 end) as paid
    from (
      select *, sum(floor(quota)::bigint) over () as base_total,
        row_number() over (order by quota - floor(quota) desc, created_at, id) as remainder_rank
      from quotas
    ) ranked group by payer
  ), balances as (
    select a.user_id, coalesce(c.paid, 0) - a.due as balance
    from amounts a left join contributions c on c.payer = a.user_id
  ), debtors as (
    select user_id, -balance as amount,
           sum(-balance) over (order by balance, user_id collate "C") as end_at
    from balances where balance < 0
  ), payees as (
    select user_id, balance as amount,
           sum(balance) over (order by balance desc, user_id collate "C") as end_at
    from balances where balance > 0
  )
  select d.user_id, p.user_id from debtors d join payees p
    on d.end_at - d.amount < p.end_at and p.end_at - p.amount < d.end_at
$$;

revoke execute on function private.expected_transfers(uuid) from public, anon, authenticated;
