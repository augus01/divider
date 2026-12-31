-- Perfil de prueba demo (grupo y salidas activas y cerradas), amigos simulados en grupos demo
-- y corrección para que quien entra a un grupo después pueda abrir las salidas aún activas.

alter table public.groups add column is_demo boolean not null default false;

alter table public.group_members add column is_simulated boolean not null default false;
alter table public.group_members drop constraint if exists group_members_user_id_fkey;
alter table public.group_members
  add constraint group_members_simulated_id_check
    check (not is_simulated or user_id in ('demo:cata', 'demo:benja', 'demo:sofi')),
  add constraint group_members_real_id_check
    check (is_simulated or user_id not like 'demo:%');

create function private.guard_group_member_simulated()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.is_simulated and not exists (select 1 from auth."user" where id = new.user_id) then
    raise exception 'invalid user';
  end if;
  return new;
end $$;
revoke execute on function private.guard_group_member_simulated() from public, anon, authenticated;

drop trigger if exists group_members_guard_simulated on public.group_members;
create trigger group_members_guard_simulated
  before insert or update on public.group_members
  for each row execute function private.guard_group_member_simulated();

-- Retención: limpia también los grupos demo junto con sus salidas.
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

  delete from public.groups
    where (is_demo and created_at + private.retention('demo_bill') <= now())
       or (not is_demo and last_activity_at + private.retention('group') <= now());

  update private.purge_state set last_purged_at = now() where id;
  return array(select key from private.pending_photo_deletions);
end $$;
revoke execute on function private.purge_expired() from public, anon, authenticated;

-- Al entrar a un grupo no se suma automáticamente a las salidas: cada persona se une al presionar la salida.
create or replace function public.join_group(p_code text, p_member_name text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups;
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_member text := btrim(coalesce(p_member_name, ''));
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if char_length(v_member) < 1 or char_length(v_member) > 40 then raise exception 'invalid member name'; end if;
  perform private.purge_expired();

  select * into v_group from public.groups where code = v_code for no key update;
  if not found then raise exception 'group not found'; end if;

  insert into public.group_members (group_id, user_id, name)
    values (v_group.id, auth.uid(), v_member)
  on conflict (group_id, user_id) do update set name = excluded.name;

  update public.groups set last_activity_at = now() where id = v_group.id returning * into v_group;
  return v_group;
end $$;
revoke execute on function public.join_group(text, text) from public, anon;
grant execute on function public.join_group(text, text) to authenticated;

-- Las salidas de un grupo demo usan amigos simulados; las de grupos reales no cambian.
-- Solo el anfitrión queda en la salida al crearla; el resto del grupo se suma al presionar la salida.
create or replace function public.create_group_bill(p_group_id uuid)
returns public.bills language plpgsql security definer set search_path = '' as $$
declare
  v_bill public.bills;
  v_demo boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_group_member(p_group_id) then raise exception 'not group member'; end if;
  perform private.purge_expired();
  perform 1 from public.groups where id = p_group_id for no key update;
  if not found then raise exception 'group not found'; end if;

  select exists (
    select 1 from public.group_members gm where gm.group_id = p_group_id and gm.is_simulated
  ) into v_demo;

  insert into public.bills (host_id, is_demo, group_id)
    values (auth.uid(), v_demo, p_group_id)
    returning * into v_bill;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    select v_bill.id, gm.user_id, gm.name, true, false
    from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid();

  return v_bill;
end $$;
revoke execute on function public.create_group_bill(uuid) from public, anon;
grant execute on function public.create_group_bill(uuid) to authenticated;

-- Quien pertenece al grupo puede unirse a una salida activa del grupo desde el libro.
create function public.join_group_bill(p_bill_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_bill public.bills;
  v_name text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into v_bill from public.bills where id = p_bill_id for no key update;
  if not found then raise exception 'bill not found'; end if;
  if v_bill.group_id is null or not private.is_group_member(v_bill.group_id) then
    raise exception 'not group member';
  end if;
  if v_bill.status = 'closed' then raise exception 'bill closed'; end if;

  select name into v_name from public.group_members
    where group_id = v_bill.group_id and user_id = auth.uid();
  if v_name is null then raise exception 'not group member'; end if;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    values (v_bill.id, auth.uid(), v_name, false, false)
  on conflict (bill_id, user_id) do nothing;

  update public.groups set last_activity_at = now() where id = v_bill.group_id;
end $$;
revoke execute on function public.join_group_bill(uuid) from public, anon;
grant execute on function public.join_group_bill(uuid) to authenticated;

-- El libro del grupo muestra las salidas activas a todo el grupo y las cerradas solo a quienes participaron.
create or replace function public.get_group_ledger(p_group_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_group jsonb;
  v_members jsonb;
  v_bills jsonb;
  v_closed jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_group_member(p_group_id) then raise exception 'not group member'; end if;

  select to_jsonb(g) into v_group from public.groups g where g.id = p_group_id;
  if v_group is null then raise exception 'group not found'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', gm.user_id, 'name', gm.name, 'joined_at', gm.joined_at
  ) order by gm.joined_at, gm.user_id), '[]'::jsonb)
    into v_members
    from public.group_members gm
    where gm.group_id = p_group_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'code', b.code,
    'host_id', b.host_id,
    'status', b.status,
    'merchant', b.merchant,
    'currency', b.currency,
    'total', b.total,
    'created_at', b.created_at,
    'closed_at', b.closed_at,
    'people', (select count(*) from public.bill_members bm where bm.bill_id = b.id),
    'is_member', exists (select 1 from public.bill_members bm where bm.bill_id = b.id and bm.user_id = auth.uid())
  ) order by b.created_at desc), '[]'::jsonb)
    into v_bills
    from public.bills b
    where b.group_id = p_group_id
      and (b.status <> 'closed'
        or exists (select 1 from public.bill_members bm where bm.bill_id = b.id and bm.user_id = auth.uid()));

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'host_id', b.host_id,
    'currency', b.currency,
    'closed_at', b.closed_at,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'amount_due', m.amount_due) order by m.joined_at, m.user_id)
      from public.bill_members m where m.bill_id = b.id
    ), '[]'::jsonb),
    'receipts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'status', r.status, 'total', r.total, 'tip_pct', r.tip_pct,
        'tip_amount', r.tip_amount, 'paid_by', r.paid_by
      ) order by r.created_at, r.id)
      from public.receipts r where r.bill_id = b.id and r.status = 'open'
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('from_user', tp.from_user, 'to_user', tp.to_user))
      from public.transfer_payments tp where tp.bill_id = b.id
    ), '[]'::jsonb)
  ) order by b.closed_at desc), '[]'::jsonb)
    into v_closed
    from public.bills b
    where b.group_id = p_group_id and b.status = 'closed'
      and exists (select 1 from public.bill_members bm where bm.bill_id = b.id and bm.user_id = auth.uid());

  return jsonb_build_object(
    'group', v_group,
    'members', v_members,
    'bills', v_bills,
    'closed', v_closed
  );
end $$;
revoke execute on function public.get_group_ledger(uuid) from public, anon;
grant execute on function public.get_group_ledger(uuid) to authenticated;

-- Inserción de ítem para las salidas de ejemplo, con sus reclamantes (una entrada por unidad).
create function private.insert_demo_item(
  p_bill_id uuid,
  p_receipt_id uuid,
  p_position integer,
  p_kind text,
  p_name text,
  p_qty integer,
  p_unit_price integer,
  p_line_total integer,
  p_claimants text[] default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_item_id uuid;
  v_uid text;
  v_shares integer;
begin
  insert into public.items (bill_id, receipt_id, kind, name, qty, unit_price, line_total, position)
    values (p_bill_id, p_receipt_id, p_kind, p_name, p_qty, p_unit_price, p_line_total, p_position)
    returning id into v_item_id;
  if p_claimants is not null then
    foreach v_uid in array p_claimants loop
      select shares into v_shares from public.claims
        where item_id = v_item_id and user_id = v_uid;
      if found then
        update public.claims set shares = v_shares + 1 where item_id = v_item_id and user_id = v_uid;
      else
        insert into public.claims (item_id, user_id, bill_id, shares)
          values (v_item_id, v_uid, p_bill_id, 1);
      end if;
    end loop;
  end if;
end $$;
revoke execute on function private.insert_demo_item(uuid, uuid, integer, text, text, integer, integer, integer, text[]) from public, anon, authenticated;

-- Perfil de prueba: un grupo y cuatro salidas demo (dos activas y dos cerradas) con datos coherentes.
create function public.create_demo_profile(p_host_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := auth.uid();
  v_name text := btrim(coalesce(p_host_name, ''));
  v_group public.groups;
  v_existing uuid;
  v_bill public.bills;
  v_receipt uuid;
  v_bills uuid[] := '{}';
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then raise exception 'invalid member name'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('demo-profile:' || v_uid)::bigint);
  perform private.purge_expired();

  select g.id into v_existing from public.groups g
    where g.created_by = v_uid and g.is_demo = true
    order by g.created_at limit 1;
  if v_existing is not null and exists (
    select 1 from public.bills b where b.host_id = v_uid and b.is_demo = true and b.group_id = v_existing
  ) then
    return jsonb_build_object('group_id', v_existing, 'created', false);
  end if;
  if v_existing is not null then
    delete from public.groups where id = v_existing;
  end if;

  insert into public.groups (name, created_by, is_demo)
    values ('Crew', v_uid, true)
    returning * into v_group;
  insert into public.group_members (group_id, user_id, name, is_simulated) values
    (v_group.id, v_uid, v_name, false),
    (v_group.id, 'demo:cata', 'Cata', true),
    (v_group.id, 'demo:benja', 'Benja', true),
    (v_group.id, 'demo:sofi', 'Sofi', true);

  -- Café La Esquina: activa, en revisión, una persona.
  insert into public.bills (host_id, is_demo, group_id, status, currency)
    values (v_uid, true, v_group.id, 'draft', 'CLP')
    returning * into v_bill;
  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    values (v_bill.id, v_uid, v_name, true, false);
  insert into public.receipts (bill_id, status, split_mode, merchant, subtotal, discount_total, total, parse_ok, tip_pct, tip_amount)
    values (v_bill.id, 'review', 'items', 'Café La Esquina', 10000, 0, 10000, true, 0, null)
    returning id into v_receipt;
  perform private.insert_demo_item(v_bill.id, v_receipt, 0, 'item', 'Cappuccino', 2, 2500, 5000, null);
  perform private.insert_demo_item(v_bill.id, v_receipt, 1, 'item', 'Jugo natural', 1, 3000, 3000, null);
  perform private.insert_demo_item(v_bill.id, v_receipt, 2, 'item', 'Medialuna', 2, 1000, 2000, null);
  perform public.sync_bill_receipts(v_bill.id);
  v_bills := array_append(v_bills, v_bill.id);

  -- Pizzería El Horno: activa, en vivo, cuatro personas con el resto de unidades por asignar.
  insert into public.bills (host_id, is_demo, group_id, status, currency)
    values (v_uid, true, v_group.id, 'open', 'CLP')
    returning * into v_bill;
  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated) values
    (v_bill.id, v_uid, v_name, true, false),
    (v_bill.id, 'demo:cata', 'Cata', false, true),
    (v_bill.id, 'demo:benja', 'Benja', false, true),
    (v_bill.id, 'demo:sofi', 'Sofi', false, true);
  insert into public.receipts (bill_id, status, split_mode, merchant, subtotal, discount_total, total, parse_ok, tip_pct, tip_amount)
    values (v_bill.id, 'open', 'items', 'Pizzería El Horno', 18000, 2000, 16000, true, 0, null)
    returning id into v_receipt;
  perform private.insert_demo_item(v_bill.id, v_receipt, 0, 'item', 'Pizza napolitana', 1, 10000, 10000, array['demo:cata']);
  perform private.insert_demo_item(v_bill.id, v_receipt, 1, 'item', 'Papas fritas', 1, 4000, 4000, array['demo:benja']);
  perform private.insert_demo_item(v_bill.id, v_receipt, 2, 'item', 'Limonada', 2, 2000, 4000, null);
  perform private.insert_demo_item(v_bill.id, v_receipt, 1000, 'discount', 'Promo almuerzo', 1, null, -2000, null);
  perform public.sync_bill_receipts(v_bill.id);
  v_bills := array_append(v_bills, v_bill.id);

  -- Picada Don Lucho: cerrada con tres personas.
  insert into public.bills (host_id, is_demo, group_id, status, currency)
    values (v_uid, true, v_group.id, 'open', 'CLP')
    returning * into v_bill;
  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated) values
    (v_bill.id, v_uid, v_name, true, false),
    (v_bill.id, 'demo:cata', 'Cata', false, true),
    (v_bill.id, 'demo:benja', 'Benja', false, true);
  insert into public.receipts (bill_id, status, split_mode, merchant, subtotal, discount_total, total, parse_ok, tip_pct, tip_amount)
    values (v_bill.id, 'open', 'items', 'Picada Don Lucho', 16000, 0, 16000, true, 0, null)
    returning id into v_receipt;
  perform private.insert_demo_item(v_bill.id, v_receipt, 0, 'item', 'Cazuela', 1, 6000, 6000, array[v_uid]);
  perform private.insert_demo_item(v_bill.id, v_receipt, 1, 'item', 'Pastel de choclo', 1, 7000, 7000, array['demo:cata']);
  perform private.insert_demo_item(v_bill.id, v_receipt, 2, 'item', 'Bebida', 2, 1500, 3000, array[v_uid, 'demo:benja']);
  perform public.sync_bill_receipts(v_bill.id);
  update public.bill_members
    set amount_due = case user_id when v_uid then 7500 when 'demo:cata' then 7000 else 1500 end
    where bill_id = v_bill.id;
  perform pg_catalog.set_config('app.closing', '1', true);
  update public.bills set status = 'closed', closed_at = now() where id = v_bill.id;
  perform pg_catalog.set_config('app.closing', '', true);
  v_bills := array_append(v_bills, v_bill.id);

  -- Fuente La Chilena: cerrada con tres personas.
  insert into public.bills (host_id, is_demo, group_id, status, currency)
    values (v_uid, true, v_group.id, 'open', 'CLP')
    returning * into v_bill;
  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated) values
    (v_bill.id, v_uid, v_name, true, false),
    (v_bill.id, 'demo:cata', 'Cata', false, true),
    (v_bill.id, 'demo:sofi', 'Sofi', false, true);
  insert into public.receipts (bill_id, status, split_mode, merchant, subtotal, discount_total, total, parse_ok, tip_pct, tip_amount)
    values (v_bill.id, 'open', 'items', 'Fuente La Chilena', 20000, 0, 20000, true, 0, null)
    returning id into v_receipt;
  perform private.insert_demo_item(v_bill.id, v_receipt, 0, 'item', 'Completo italiano', 3, 3000, 9000, array['demo:cata', 'demo:cata', 'demo:sofi']);
  perform private.insert_demo_item(v_bill.id, v_receipt, 1, 'item', 'Churrasco', 1, 5000, 5000, array[v_uid]);
  perform private.insert_demo_item(v_bill.id, v_receipt, 2, 'item', 'Cerveza', 2, 3000, 6000, array[v_uid, 'demo:sofi']);
  perform public.sync_bill_receipts(v_bill.id);
  update public.bill_members
    set amount_due = case user_id when v_uid then 8000 when 'demo:cata' then 6000 else 6000 end
    where bill_id = v_bill.id;
  perform pg_catalog.set_config('app.closing', '1', true);
  update public.bills set status = 'closed', closed_at = now() where id = v_bill.id;
  perform pg_catalog.set_config('app.closing', '', true);
  v_bills := array_append(v_bills, v_bill.id);

  return jsonb_build_object('group_id', v_group.id, 'created', true, 'bill_ids', to_jsonb(v_bills));
end $$;
revoke execute on function public.create_demo_profile(text) from public, anon;
grant execute on function public.create_demo_profile(text) to authenticated;
