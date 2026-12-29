-- Quien llega con el código a una salida cerrada ve su resumen sin sumarse a ella: la lista de
-- personas y los montos quedan como se cerraron. El permiso de lectura se guarda aparte.

-- Deja sin efecto la migración anterior, que sumaba a esa persona como integrante.
create or replace function public.join_bill(bill_code text, member_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id into bid from public.bills where code = upper(bill_code) and status in ('review', 'open');
  if bid is null then raise exception 'bill not found'; end if;
  insert into public.bill_members (bill_id, user_id, name) values (bid, auth.uid(), member_name)
  on conflict (bill_id, user_id) do update set name = excluded.name;
  return bid;
end $$;

create table public.closed_bill_viewers (
  bill_id uuid not null references public.bills(id) on delete cascade,
  user_id text not null references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bill_id, user_id)
);
alter table public.closed_bill_viewers enable row level security;
revoke all on public.closed_bill_viewers from anon, authenticated;

create or replace function private.can_read(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(b) or exists (
    select 1 from public.closed_bill_viewers v join public.bills c on c.id = v.bill_id
    where v.bill_id = b and v.user_id = auth.uid() and c.status = 'closed')
$$;
revoke execute on function private.can_read(uuid) from anon, public;
grant execute on function private.can_read(uuid) to authenticated;

-- Devuelve el id de la salida cerrada con ese código, o null si no hay una.
create or replace function public.view_closed_bill(bill_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select id into bid from public.bills where code = upper(bill_code) and status = 'closed';
  if bid is null then return null; end if;
  insert into public.closed_bill_viewers (bill_id, user_id) values (bid, auth.uid())
  on conflict do nothing;
  return bid;
end $$;
revoke execute on function public.view_closed_bill(text) from anon, public;
grant execute on function public.view_closed_bill(text) to authenticated;

drop policy bills_select on public.bills;
create policy bills_select on public.bills for select to authenticated using (private.can_read(id));
drop policy members_select on public.bill_members;
create policy members_select on public.bill_members for select to authenticated using (private.can_read(bill_id));
drop policy items_select on public.items;
create policy items_select on public.items for select to authenticated using (private.can_read(bill_id));
drop policy claims_select on public.claims;
create policy claims_select on public.claims for select to authenticated using (private.can_read(bill_id));
drop policy receipts_select on public.receipts;
create policy receipts_select on public.receipts for select to authenticated using (private.can_read(bill_id));
drop policy game_rounds_select on public.game_rounds;
create policy game_rounds_select on public.game_rounds for select to authenticated using (private.can_read(bill_id));
drop policy game_scores_select on public.game_scores;
create policy game_scores_select on public.game_scores for select to authenticated using (private.can_read(bill_id));
