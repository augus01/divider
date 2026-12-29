alter table public.payout_details alter column rut drop not null;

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

create or replace function public.save_payout_details(
  p_bill_id uuid, p_holder_name text, p_rut text, p_bank text, p_account_type text, p_account_number text, p_email text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  bill_status text;
  caller text := auth.uid();
begin
  if not private.is_member(p_bill_id) then
    raise insufficient_privilege using message = 'not a member';
  end if;
  select status into bill_status from public.bills where id = p_bill_id for no key update;
  if not private.is_payer(p_bill_id, caller) then raise exception 'not payer'; end if;
  if private.payout_details_expired(p_bill_id) then raise exception 'payout details expired'; end if;
  if bill_status = 'closed' and not exists (
    select from private.expected_transfers(p_bill_id) t where t.payee = caller and not exists (
      select from public.transfer_payments p
      where p.bill_id = p_bill_id and p.from_user = t.debtor and p.to_user = t.payee
    )
  ) then raise exception 'no pending transfers'; end if;

  p_rut := nullif(btrim(p_rut), '');
  if (
    char_length(btrim(p_holder_name)) between 1 and 80
    and (p_rut is null or p_rut ~ '^[0-9]{6,8}-[0-9K]$')
    and char_length(btrim(p_bank)) between 1 and 60
    and p_account_type in ('Cuenta corriente', 'Cuenta vista', 'Cuenta RUT', 'Cuenta de ahorro')
    and p_account_number ~ '^[0-9]{4,20}$'
    and char_length(p_email) <= 120 and p_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ) is not true then raise exception 'invalid payout details'; end if;

  insert into public.payout_details (bill_id, user_id, holder_name, rut, bank, account_type, account_number, email)
    values (p_bill_id, caller, btrim(p_holder_name), p_rut, btrim(p_bank), p_account_type, p_account_number, p_email)
  on conflict (bill_id, user_id) do update
    set holder_name = excluded.holder_name, rut = excluded.rut, bank = excluded.bank,
        account_type = excluded.account_type, account_number = excluded.account_number,
        email = excluded.email, updated_at = now();
end $$;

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
