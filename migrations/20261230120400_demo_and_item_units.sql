-- Salidas demo con amigos simulados (retención de 24 horas) y asignación por unidades en ítems con qty > 1.

alter table public.bills
  add column is_demo boolean not null default false;

alter table public.bill_members
  add column is_simulated boolean not null default false;

alter table public.bill_members drop constraint bill_members_user_id_fkey;
alter table public.bill_members
  add constraint bill_members_simulated_id_check
    check (not is_simulated or user_id in ('demo:cata', 'demo:benja', 'demo:sofi')),
  add constraint bill_members_real_id_check
    check (is_simulated or user_id not like 'demo:%'),
  add constraint bill_members_simulated_not_host_check
    check (not (is_simulated and is_host));

delete from public.claims c
  where not exists (
    select 1 from public.bill_members m where m.bill_id = c.bill_id and m.user_id = c.user_id
  );
alter table public.claims drop constraint claims_user_id_fkey;
alter table public.claims
  add constraint claims_member_fk
    foreign key (bill_id, user_id) references public.bill_members (bill_id, user_id) on delete cascade;

create function private.guard_bill_member_simulated()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_simulated then
    if not exists (select 1 from public.bills where id = new.bill_id and is_demo = true) then
      raise exception 'not demo bill';
    end if;
  else
    if not exists (select 1 from auth."user" where id = new.user_id) then
      raise exception 'invalid user';
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.guard_bill_member_simulated() from public, anon, authenticated;

create trigger bill_members_guard_simulated
  before insert or update on public.bill_members
  for each row execute function private.guard_bill_member_simulated();

create or replace function public.guard_bill_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_demo is distinct from old.is_demo then
    raise exception 'cannot change demo flag';
  end if;
  if old.status = 'closed' then
    if old.receipt_path is not null and new.receipt_path is null
      and old.closed_at + private.retention('receipt_photo') <= now()
      and (to_jsonb(new) - 'receipt_path') = (to_jsonb(old) - 'receipt_path')
      and current_user = (
        select pg_get_userbyid(proowner) from pg_proc where oid = 'public.ack_deleted_photos(text[])'::regprocedure
      ) then
      return new;
    end if;
    raise exception 'bill closed';
  end if;
  if new.status = 'closed' and coalesce(current_setting('app.closing', true), '') <> '1' then
    raise exception 'use close_bill';
  end if;
  return new;
end $$;

-- Plazo de retención de 24 horas para salidas demo (abiertas o cerradas).
create or replace function private.retention(kind text)
returns interval language plpgsql immutable set search_path = '' as $$
begin
  case kind
    when 'payout' then return interval '7 days';
    when 'receipt_photo' then return interval '7 days';
    when 'bill' then return interval '30 days';
    when 'demo_bill' then return interval '24 hours';
    else raise invalid_parameter_value;
  end case;
end $$;

create or replace function private.purge_expired()
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.purge_state where id for update;
  perform 1 from public.bills
    where (status = 'closed' and (closed_at + private.retention('receipt_photo') <= now()
        or closed_at + private.retention('bill') <= now()))
      or (is_demo and created_at + private.retention('demo_bill') <= now())
    order by id for update;

  with expired_photos as (
    delete from private.bill_receipt_photos p using public.bills b
    where p.bill_id = b.id
      and ((b.status = 'closed'
          and (b.closed_at + private.retention('receipt_photo') <= now()
            or b.closed_at + private.retention('bill') <= now()))
        or (b.is_demo and b.created_at + private.retention('demo_bill') <= now()))
    returning p.key
  )
  insert into private.pending_photo_deletions (key)
    select key from expired_photos
    on conflict do nothing;

  if to_regclass('public.payout_details') is not null then
    execute 'delete from public.payout_details p using public.bills b
      where p.bill_id = b.id and b.status = ''closed''
        and b.closed_at + private.retention(''payout'') <= now()';
  end if;

  delete from public.bills
    where (status = 'closed' and closed_at + private.retention('bill') <= now())
       or (is_demo and created_at + private.retention('demo_bill') <= now());

  update private.purge_state set last_purged_at = now() where id;
  return array(select key from private.pending_photo_deletions);
end $$;
revoke execute on function private.purge_expired() from public, anon, authenticated;

-- Límites de frecuencia para las nuevas acciones de demo y unidades.
alter table private.guest_rate_limits drop constraint guest_rate_limits_action_check;
alter table private.guest_rate_limits
  add constraint guest_rate_limits_action_check
    check (action in ('create', 'join', 'demo', 'claim'));

create or replace function public.take_guest_rate_limit(p_action text, p_subject text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', now());
  attempt_limit integer;
  accepted boolean;
begin
  attempt_limit := case p_action
    when 'create' then 10
    when 'join' then 15
    when 'demo' then 60
    when 'claim' then 120
  end;
  if attempt_limit is null or p_subject is null or char_length(p_subject) <> 64 then
    raise invalid_parameter_value;
  end if;
  delete from private.guest_rate_limits where minute < current_minute - interval '10 minutes';
  insert into private.guest_rate_limits (action, subject, minute, attempts)
    values (p_action, p_subject, current_minute, 1)
  on conflict (action, subject, minute)
    do update set attempts = private.guest_rate_limits.attempts + 1
    where private.guest_rate_limits.attempts < attempt_limit
  returning true into accepted;
  return coalesce(accepted, false);
end $$;
revoke execute on function public.take_guest_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.take_guest_rate_limit(text, text) to service_role;

-- Crear cuenta: acepta p_is_demo para marcar salidas de prueba.
drop function public.create_bill(text);

create function public.create_bill(host_name text, p_is_demo boolean default false)
returns public.bills language plpgsql security definer set search_path = '' as $$
declare b public.bills;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform private.purge_expired();
  insert into public.bills (host_id, is_demo)
    values (auth.uid(), coalesce(p_is_demo, false))
    returning * into b;
  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    values (b.id, auth.uid(), host_name, true, false);
  return b;
end $$;
revoke execute on function public.create_bill(text, boolean) from anon, public;
grant execute on function public.create_bill(text, boolean) to authenticated;

-- Amigos simulados exclusivos de salidas demo (solo el anfitrión puede avanzar la demo).
create function public.demo_join_member(p_bill_id uuid, p_member_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  b public.bills;
  v_user_id text;
  v_name text;
  v_inserted boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into b from public.bills where id = p_bill_id and host_id = auth.uid() for no key update;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'open' then raise exception 'bill not open'; end if;

  case p_member_key
    when 'cata' then v_user_id := 'demo:cata'; v_name := 'Cata';
    when 'benja' then v_user_id := 'demo:benja'; v_name := 'Benja';
    when 'sofi' then v_user_id := 'demo:sofi'; v_name := 'Sofi';
    else raise exception 'invalid demo member';
  end case;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    values (p_bill_id, v_user_id, v_name, false, true)
  on conflict (bill_id, user_id) do nothing
  returning true into v_inserted;

  return coalesce(v_inserted, false);
end $$;
revoke execute on function public.demo_join_member(uuid, text) from anon, public;
grant execute on function public.demo_join_member(uuid, text) to authenticated;

create function public.demo_claim_item(p_bill_id uuid, p_member_key text, p_item_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  b public.bills;
  v_user_id text;
  v_qty integer;
  v_taken integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into b from public.bills where id = p_bill_id and host_id = auth.uid() for share;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'open' then raise exception 'bill not open'; end if;

  v_user_id := case p_member_key
    when 'cata' then 'demo:cata'
    when 'benja' then 'demo:benja'
    when 'sofi' then 'demo:sofi'
    else null
  end;
  if v_user_id is null then raise exception 'invalid demo member'; end if;
  if not exists (
    select 1 from public.bill_members
    where bill_id = p_bill_id and user_id = v_user_id and is_simulated = true
  ) then raise exception 'not member'; end if;

  select i.qty into v_qty
    from public.items i
    join public.receipts r on r.id = i.receipt_id
    where i.id = p_item_id and i.bill_id = p_bill_id and i.kind = 'item'
      and r.status = 'open' and r.split_mode = 'items'
    for update of i;
  if not found then raise exception 'item not found'; end if;

  if exists (select 1 from public.claims where item_id = p_item_id and user_id = v_user_id) then
    return false;
  end if;

  select coalesce(sum(shares), 0) into v_taken from public.claims where item_id = p_item_id;
  if v_taken >= v_qty then
    return false;
  end if;

  insert into public.claims (item_id, user_id, bill_id, shares)
    values (p_item_id, v_user_id, p_bill_id, 1)
  on conflict (item_id, user_id) do nothing;
  return true;
end $$;
revoke execute on function public.demo_claim_item(uuid, text, uuid) from anon, public;
grant execute on function public.demo_claim_item(uuid, text, uuid) to authenticated;

create function public.demo_mark_paid(p_bill_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  b public.bills;
  v_debtor text;
  v_payee text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into b from public.bills where id = p_bill_id and host_id = auth.uid() for no key update;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'closed' then raise exception 'bill not closed'; end if;

  if exists (
    select 1 from public.transfer_payments tp
    join public.bill_members m on m.bill_id = tp.bill_id and m.user_id = tp.from_user
    where tp.bill_id = p_bill_id and m.is_simulated = true
  ) then
    return null;
  end if;

  select t.debtor, t.payee into v_debtor, v_payee
    from private.expected_transfers(p_bill_id) t
    join public.bill_members m on m.bill_id = p_bill_id and m.user_id = t.debtor
    where m.is_simulated = true
    order by array_position(array['demo:cata', 'demo:benja', 'demo:sofi'], t.debtor), t.payee
    limit 1;

  if v_debtor is null then
    return null;
  end if;

  insert into public.transfer_payments (bill_id, from_user, to_user)
    values (p_bill_id, v_debtor, v_payee)
  on conflict do nothing;

  if not exists (
    select from private.expected_transfers(p_bill_id) t where t.payee = v_payee and not exists (
      select from public.transfer_payments p
      where p.bill_id = p_bill_id and p.from_user = t.debtor and p.to_user = t.payee
    )
  ) then
    delete from public.payout_details where bill_id = p_bill_id and user_id = v_payee;
  end if;

  return v_debtor;
end $$;
revoke execute on function public.demo_mark_paid(uuid) from anon, public;
grant execute on function public.demo_mark_paid(uuid) to authenticated;

-- Toma de unidades individuales en ítems con qty > 1.
create function public.set_item_claim(p_item_id uuid, p_shares integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_bill_id uuid;
  v_bill_status text;
  v_qty integer;
  v_other integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_shares is null then raise exception 'invalid shares'; end if;

  select i.bill_id, b.status, i.qty into v_bill_id, v_bill_status, v_qty
    from public.items i
    join public.receipts r on r.id = i.receipt_id
    join public.bills b on b.id = i.bill_id
    where i.id = p_item_id and i.kind = 'item' and r.split_mode = 'items'
    for share of b
    for update of i;
  if not found then raise exception 'item not found'; end if;
  if not private.is_member(v_bill_id) then raise exception 'not member'; end if;
  if v_bill_status <> 'open' then raise exception 'bill closed'; end if;
  if p_shares < 0 or p_shares > v_qty then raise exception 'invalid shares'; end if;

  if p_shares = 0 then
    delete from public.claims where item_id = p_item_id and user_id = auth.uid();
    return;
  end if;

  if p_shares > 1 then
    select coalesce(sum(shares), 0) into v_other
      from public.claims
      where item_id = p_item_id and user_id <> auth.uid();
    if v_other + p_shares > v_qty then
      raise exception 'not enough units';
    end if;
  end if;

  insert into public.claims (item_id, user_id, bill_id, shares)
    values (p_item_id, auth.uid(), v_bill_id, p_shares)
  on conflict (item_id, user_id) do update set shares = excluded.shares;
end $$;
revoke execute on function public.set_item_claim(uuid, integer) from anon, public;
grant execute on function public.set_item_claim(uuid, integer) to authenticated;

-- Al dividir un ítem con qty > 1 en partes iguales, cubrir siempre todas sus unidades.
create or replace function public.split_item(it uuid, users text[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_bill_id uuid;
  v_bill_status text;
  v_qty integer;
  v_n integer;
  v_shares integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select b.id, b.status, i.qty into v_bill_id, v_bill_status, v_qty from public.bills b
    join public.items i on i.bill_id = b.id
    where i.id = it and b.host_id = auth.uid() for update of b;
  if not found then raise exception 'not host'; end if;
  if v_bill_status <> 'open' then raise exception 'bill closed'; end if;
  if users is null or cardinality(users) < 1 then raise exception 'no users'; end if;
  if exists (
    select 1 from unnest(users) u
    where not exists (select 1 from public.bill_members m where m.bill_id = v_bill_id and m.user_id = u)
  ) then raise exception 'not member'; end if;

  select count(distinct u) into v_n from unnest(users) u;
  v_shares := case
    when v_n >= v_qty then 1
    when v_qty % v_n = 0 then v_qty / v_n
    else v_qty
  end;

  delete from public.claims c where c.item_id = it and not (c.user_id = any (users));
  insert into public.claims (item_id, user_id, bill_id, shares)
    select it, u, v_bill_id, v_shares from (select distinct unnest(users) as u) s
  on conflict (item_id, user_id) do update set shares = excluded.shares;
end $$;

-- El cierre exige que ningún ítem quede con unidades sin asignar (sum(shares) >= qty).
create or replace function public.close_bill(b uuid, amounts jsonb, claim_snapshot jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  bill public.bills;
  current_claims jsonb;
  has_unclaimed boolean;
  n_members int;
  n_keys int;
  n_matched int;
  total_sum bigint;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into bill from public.bills where id = b for update;
  if bill.id is null or bill.host_id <> auth.uid() then raise exception 'not host'; end if;
  if bill.status <> 'open' then raise exception 'bill not open'; end if;
  if exists (select 1 from public.receipts r where r.bill_id = b and r.status <> 'open') then
    raise exception 'receipt in review';
  end if;
  if amounts is null or jsonb_typeof(amounts) <> 'object' then raise exception 'members mismatch'; end if;

  select count(*) into n_members from public.bill_members where bill_id = b;
  select count(*) into n_keys from jsonb_object_keys(amounts);
  select count(*) into n_matched
    from public.bill_members m where m.bill_id = b and amounts ? m.user_id::text;
  if n_keys <> n_members or n_matched <> n_members then raise exception 'members mismatch'; end if;

  select jsonb_object_agg(item_id, owners), bool_or(owners is null or total_shares < qty)
    into current_claims, has_unclaimed
    from (
      select i.id as item_id,
        i.qty,
        jsonb_object_agg(c.user_id, c.shares) filter (where m.user_id is not null) as owners,
        coalesce(sum(c.shares) filter (where m.user_id is not null), 0) as total_shares
      from public.items i
      join public.receipts r on r.id = i.receipt_id and r.split_mode = 'items'
      left join public.claims c on c.item_id = i.id and c.bill_id = i.bill_id
      left join public.bill_members m on m.bill_id = c.bill_id and m.user_id = c.user_id
      where i.bill_id = b and i.kind = 'item'
      group by i.id, i.qty
    ) per_item;
  if has_unclaimed or (current_claims is null and not exists (
    select 1 from public.receipts r where r.bill_id = b and r.split_mode = 'equal' and r.total > 0
  )) then raise exception 'unclaimed items'; end if;
  if coalesce(current_claims, '{}') is distinct from coalesce(claim_snapshot, '{}') then raise exception 'claims changed'; end if;

  if exists (select 1 from jsonb_each(amounts) e where jsonb_typeof(e.value) <> 'number') then
    raise exception 'invalid amount';
  end if;
  if exists (
    select 1 from jsonb_each(amounts) e
    where (e.value)::numeric < 0 or (e.value)::numeric <> trunc((e.value)::numeric)
  ) then raise exception 'invalid amount'; end if;

  select coalesce(sum((e.value)::bigint), 0) into total_sum from jsonb_each(amounts) e;
  if bill.total is not null and total_sum < bill.total then raise exception 'sum below total'; end if;

  update public.bill_members m
     set amount_due = (amounts ->> m.user_id::text)::integer
   where m.bill_id = b;
  perform set_config('app.closing', '1', true);
  update public.bills set status = 'closed', closed_at = now() where id = b;
  perform set_config('app.closing', '', true);
end $$;
