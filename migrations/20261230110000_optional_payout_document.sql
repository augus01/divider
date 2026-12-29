do $$
begin
  if exists (
    select from information_schema.columns
    where table_schema = 'public' and table_name = 'payout_details' and column_name = 'rut'
  ) then
    alter table public.payout_details rename column rut to document_id;
  end if;
end $$;

alter table public.payout_details alter column document_id drop not null;

drop function public.save_payout_details(uuid, text, text, text, text, text, text);
create function public.save_payout_details(
  p_bill_id uuid, p_holder_name text, p_document_id text, p_bank text, p_account_type text, p_account_number text, p_email text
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

  p_document_id := nullif(btrim(p_document_id), '');
  if (
    char_length(btrim(p_holder_name)) between 1 and 80
    and (p_document_id is null or p_document_id ~ '^([0-9]{6,8}-[0-9K]|[VEJGPC]-[0-9]{6,9}(-[0-9])?)$')
    and char_length(btrim(p_bank)) between 1 and 60
    and char_length(btrim(p_account_type)) between 1 and 40
    and p_account_number ~ '^[0-9]{4,20}$'
    and (p_email = '' or (char_length(p_email) <= 120 and p_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'))
  ) is not true then raise exception 'invalid payout details'; end if;

  insert into public.payout_details (bill_id, user_id, holder_name, document_id, bank, account_type, account_number, email)
    values (p_bill_id, caller, btrim(p_holder_name), p_document_id, btrim(p_bank), btrim(p_account_type), p_account_number, p_email)
  on conflict (bill_id, user_id) do update
    set holder_name = excluded.holder_name, document_id = excluded.document_id, bank = excluded.bank,
        account_type = excluded.account_type, account_number = excluded.account_number,
        email = excluded.email, updated_at = now();
end $$;

revoke execute on function public.save_payout_details(uuid, text, text, text, text, text, text) from public, anon;
grant execute on function public.save_payout_details(uuid, text, text, text, text, text, text) to authenticated;
