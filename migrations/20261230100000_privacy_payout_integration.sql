create or replace function private.payout_details_expired(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.bills x where x.id = b and x.closed_at + private.retention('payout') <= now()
  )
$$;

drop trigger bill_members_purge_payout_details on public.bill_members;
drop trigger payout_details_purge on public.payout_details;
drop function private.purge_payout_details();

-- Mismo reparto que settleUp: mayor resto por boleta y cruce por saldo, con desempates estables.
create function private.expected_transfers(b uuid)
returns table (debtor text, payee text) language sql stable set search_path = '' as $$
  with amounts as (
    select m.user_id, coalesce(m.amount_due, 0) as due
    from public.bill_members m where m.bill_id = b
  ), weights as (
    select r.id, r.created_at, coalesce(r.paid_by, x.host_id) as payer,
           coalesce(r.total, 0) + floor(coalesce(r.total, 0)::numeric * r.tip_pct / 100 + 0.5) as weight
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

create or replace function public.set_transfer_paid(p_bill_id uuid, p_to_user text, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  bill_status text;
  caller text := auth.uid();
begin
  if not private.is_member(p_bill_id) then
    raise insufficient_privilege using message = 'not a member';
  end if;
  select status into bill_status from public.bills where id = p_bill_id for no key update;
  if bill_status is distinct from 'closed' then raise exception 'bill not closed'; end if;
  if not exists (
    select from private.expected_transfers(p_bill_id) t where t.debtor = caller and t.payee = p_to_user
  ) then raise exception 'not transfer debtor'; end if;

  if p_paid then
    insert into public.transfer_payments (bill_id, from_user, to_user) values (p_bill_id, caller, p_to_user)
    on conflict do nothing;
    if not exists (
      select from private.expected_transfers(p_bill_id) t where t.payee = p_to_user and not exists (
        select from public.transfer_payments p
        where p.bill_id = p_bill_id and p.from_user = t.debtor and p.to_user = t.payee
      )
    ) then
      delete from public.payout_details where bill_id = p_bill_id and user_id = p_to_user;
    end if;
  else
    delete from public.transfer_payments
      where bill_id = p_bill_id and from_user = caller and to_user = p_to_user;
  end if;
end $$;
