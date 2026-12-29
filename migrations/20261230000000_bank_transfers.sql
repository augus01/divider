-- Datos para transferirle a quien pagó una boleta y quién marcó que ya le pagó.
-- Los datos bancarios llevan RUT y número de cuenta: los ve solo la mesa y duran hasta un día después del cierre.

create table public.payout_details (
  bill_id uuid not null,
  user_id text not null,
  holder_name text not null,
  document_id text not null,
  bank text not null,
  account_type text not null,
  account_number text not null,
  -- Vacío si no viene: es opcional.
  email text not null,
  updated_at timestamptz not null default now(),
  primary key (bill_id, user_id),
  foreign key (bill_id, user_id) references public.bill_members (bill_id, user_id) on delete cascade
);

create table public.transfer_payments (
  bill_id uuid not null,
  from_user text not null,
  to_user text not null,
  paid_at timestamptz not null default now(),
  primary key (bill_id, from_user, to_user),
  foreign key (bill_id, from_user) references public.bill_members (bill_id, user_id) on delete cascade,
  foreign key (bill_id, to_user) references public.bill_members (bill_id, user_id) on delete cascade,
  check (from_user <> to_user)
);
create index transfer_payments_to_idx on public.transfer_payments (bill_id, to_user);

create function private.is_payer(b uuid, u text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.receipts r join public.bills x on x.id = r.bill_id
    where r.bill_id = b and coalesce(r.paid_by, x.host_id) = u
  )
$$;

create function private.payout_details_expired(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bills x where x.id = b and x.closed_at <= now() - interval '1 day')
$$;

revoke execute on function private.is_payer(uuid, text), private.payout_details_expired(uuid) from public, anon;
grant execute on function private.is_payer(uuid, text), private.payout_details_expired(uuid) to authenticated;

-- Solo se escribe a través de save_payout_details y set_transfer_paid.
alter table public.payout_details enable row level security;
alter table public.transfer_payments enable row level security;
revoke insert, update, delete, truncate on public.payout_details, public.transfer_payments from anon, authenticated;
grant select on public.payout_details, public.transfer_payments to authenticated;

-- Si el anfitrión cambia a quien pagó, los datos del anterior dejan de verse para el resto.
create policy payout_details_select on public.payout_details for select to authenticated
  using (
    private.is_member(bill_id) and not private.payout_details_expired(bill_id)
    and (user_id = (select auth.uid()) or private.is_payer(bill_id, user_id))
  );
create policy transfer_payments_select on public.transfer_payments for select to authenticated
  using (private.is_member(bill_id));

-- El backend no tiene tareas programadas: lo vencido se borra cada vez que alguien crea una mesa, entra a una o guarda datos.
create function private.purge_payout_details()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.payout_details d using public.bills b
    where b.id = d.bill_id and b.closed_at <= now() - interval '1 day';
  return null;
end $$;
revoke execute on function private.purge_payout_details() from public, anon, authenticated;

create trigger bill_members_purge_payout_details after insert on public.bill_members
  for each statement execute function private.purge_payout_details();
create trigger payout_details_purge after insert or update on public.payout_details
  for each statement execute function private.purge_payout_details();

create function public.save_payout_details(
  p_bill_id uuid, p_holder_name text, p_document_id text, p_bank text, p_account_type text, p_account_number text, p_email text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_bill_id) then
    raise insufficient_privilege using message = 'not a member';
  end if;
  if not private.is_payer(p_bill_id, auth.uid()) then raise exception 'not payer'; end if;
  if private.payout_details_expired(p_bill_id) then raise exception 'payout details expired'; end if;
  -- Se valida aquí y no con un check: su error copiaría la fila, con los datos, al registro de la base.
  if (
    char_length(btrim(p_holder_name)) between 1 and 80
    and p_document_id ~ '^([0-9]{6,8}-[0-9K]|[VEJGPC]-[0-9]{6,9}(-[0-9])?)$'
    and char_length(btrim(p_bank)) between 1 and 60
    and char_length(btrim(p_account_type)) between 1 and 40
    and p_account_number ~ '^[0-9]{4,20}$'
    and (p_email = '' or (char_length(p_email) <= 120 and p_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'))
  ) is not true then raise exception 'invalid payout details'; end if;

  insert into public.payout_details (bill_id, user_id, holder_name, document_id, bank, account_type, account_number, email)
    values (p_bill_id, auth.uid(), btrim(p_holder_name), p_document_id, btrim(p_bank), btrim(p_account_type), p_account_number, p_email)
  on conflict (bill_id, user_id) do update
    set holder_name = excluded.holder_name, document_id = excluded.document_id, bank = excluded.bank,
        account_type = excluded.account_type, account_number = excluded.account_number,
        email = excluded.email, updated_at = now();
end $$;

-- Cada persona marca o desmarca solo sus propios pagos, y con los montos ya fijos.
create function public.set_transfer_paid(p_bill_id uuid, p_to_user text, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_bill_id) then
    raise insufficient_privilege using message = 'not a member';
  end if;
  if not exists (select 1 from public.bills where id = p_bill_id and status = 'closed') then
    raise exception 'bill not closed';
  end if;
  if p_to_user is null or p_to_user = auth.uid() or not private.is_payer(p_bill_id, p_to_user) then
    raise exception 'not payer';
  end if;
  if p_paid then
    insert into public.transfer_payments (bill_id, from_user, to_user) values (p_bill_id, auth.uid(), p_to_user)
    on conflict do nothing;
  else
    delete from public.transfer_payments
      where bill_id = p_bill_id and from_user = auth.uid() and to_user = p_to_user;
  end if;
end $$;

revoke execute on function
  public.save_payout_details(uuid, text, text, text, text, text, text), public.set_transfer_paid(uuid, text, boolean)
  from public, anon;
grant execute on function
  public.save_payout_details(uuid, text, text, text, text, text, text), public.set_transfer_paid(uuid, text, boolean)
  to authenticated;
