-- Recargo con monto fijo y dos minijuegos de azar sincronizados: ruleta y cara o sello.

alter table public.game_rounds drop constraint if exists game_rounds_game_check;
alter table public.game_rounds add constraint game_rounds_game_check
  check (game in ('reflejos', 'pulso', 'latido', 'punteria', 'orden', 'colores', 'memoria', 'distinto', 'ruleta', 'moneda'));

alter table public.game_rounds drop constraint if exists game_rounds_castigo_kind_check;
alter table public.game_rounds add constraint game_rounds_castigo_kind_check
  check (castigo_kind in ('none', 'recargo', 'monto'));

alter table public.game_rounds
  add column castigo_amount integer check (castigo_amount is null or (castigo_amount >= 1 and castigo_amount <= 100000000)),
  add column target_user_id text references auth."user"(id) on delete set null,
  add column coin_choice text check (coin_choice is null or coin_choice in ('cara', 'sello')),
  add column coin_result text check (coin_result is null or coin_result in ('cara', 'sello'));

alter table public.game_rounds add constraint game_rounds_castigo_monto_required_check
  check (castigo_kind <> 'monto' or castigo_amount is not null);

drop function if exists public.create_game_round(uuid, text, text, integer);

create function public.create_game_round(
  p_bill_id uuid,
  p_game text,
  p_castigo_kind text default 'none',
  p_castigo_pct integer default 10,
  p_castigo_amount integer default null,
  p_target_user_id text default null
)
returns public.game_rounds language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  v_kind text;
  v_pct integer;
  v_amount integer;
  v_target text;
  v_players text[];
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_host(p_bill_id) then raise exception 'not host'; end if;
  if p_game is null or p_game not in (
    'reflejos', 'pulso', 'latido', 'punteria', 'orden', 'colores', 'memoria', 'distinto', 'ruleta', 'moneda'
  ) then
    raise exception 'invalid game';
  end if;

  select array(
    select m.user_id from public.bill_members m
    where m.bill_id = p_bill_id and (m.user_id = auth.uid() or exists (
      select 1 from public.lobby_presence p
      where p.bill_id = m.bill_id and p.user_id = m.user_id and p.expires_at > now()
    ))
    order by m.user_id
  ) into v_players;

  if p_game in ('ruleta', 'moneda') then
    if coalesce(cardinality(v_players), 0) < 2 then
      raise exception 'need at least two players';
    end if;
    v_kind := 'none';
    v_pct := 10;
    v_amount := null;
    if p_game = 'ruleta' then
      v_target := v_players[1 + floor(pg_catalog.random() * cardinality(v_players))::integer];
    else
      v_target := coalesce(p_target_user_id, auth.uid());
      if not (v_target = any(v_players)) then
        raise exception 'invalid target player';
      end if;
    end if;
  else
    v_target := null;
    v_kind := case when p_game = 'latido' then 'none' else coalesce(p_castigo_kind, 'none') end;
    if v_kind not in ('none', 'recargo', 'monto') then raise exception 'invalid castigo'; end if;

    v_pct := coalesce(p_castigo_pct, 10);
    if v_pct not in (5, 10, 15, 20) then raise exception 'invalid pct'; end if;

    if v_kind = 'monto' then
      if p_castigo_amount is null or p_castigo_amount < 1 or p_castigo_amount > 100000000 then
        raise exception 'invalid amount';
      end if;
      v_amount := p_castigo_amount;
    else
      v_amount := null;
    end if;
  end if;

  insert into public.game_rounds (
    bill_id, game, castigo_kind, castigo_pct, castigo_amount, target_user_id, created_by, player_ids
  )
  values (p_bill_id, p_game, v_kind, v_pct, v_amount, v_target, auth.uid(), v_players)
  returning * into r;
  return r;
end $$;

create function public.flip_round_coin(p_round_id uuid, p_choice text)
returns public.game_rounds language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  v_result text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_choice is null or p_choice not in ('cara', 'sello') then raise exception 'invalid choice'; end if;

  select * into r from public.game_rounds where id = p_round_id for update;
  if r.id is null then raise exception 'round not found'; end if;
  if r.game <> 'moneda' then raise exception 'invalid game'; end if;
  if not private.is_member(r.bill_id) then raise exception 'not member'; end if;

  -- Idempotente: una vez lanzada la moneda, cualquier reintento devuelve el resultado guardado.
  if r.coin_result is not null then return r; end if;

  if r.target_user_id is distinct from auth.uid() then raise exception 'not target player'; end if;
  if exists (
    select 1 from public.game_rounds g
    where g.bill_id = r.bill_id and (g.created_at, g.id) > (r.created_at, r.id)
  ) then raise exception 'round superseded'; end if;

  v_result := case when pg_catalog.random() < 0.5 then 'cara' else 'sello' end;
  update public.game_rounds
    set coin_choice = p_choice, coin_result = v_result
    where id = r.id
    returning * into r;
  return r;
end $$;

create or replace function public.submit_game_score(p_round_id uuid, p_score_ms integer)
returns public.game_scores language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  s public.game_scores;
  v_joined_at timestamptz;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into r from public.game_rounds where id = p_round_id;
  if r.id is null then raise exception 'round not found'; end if;
  if r.game in ('ruleta', 'moneda') then raise exception 'invalid game'; end if;

  select m.joined_at into v_joined_at from public.bill_members m
    where m.bill_id = r.bill_id and m.user_id = auth.uid();
  if not found then raise exception 'not member'; end if;

  -- El primer puntaje queda fijo: repetir el envío devuelve el guardado.
  select * into s from public.game_scores where round_id = r.id and user_id = auth.uid();
  if found then return s; end if;

  if v_joined_at > r.created_at then raise exception 'joined after round'; end if;
  if r.player_ids is not null and not (auth.uid() = any(r.player_ids)) then raise exception 'not in round'; end if;
  if exists (
    select 1 from public.game_rounds g
    where g.bill_id = r.bill_id and (g.created_at, g.id) > (r.created_at, r.id)
  ) then raise exception 'round superseded'; end if;

  if p_score_ms is null then raise exception 'invalid score'; end if;
  if r.game = 'reflejos' and (p_score_ms < 100 or p_score_ms > 3000) then raise exception 'invalid score'; end if;
  if r.game = 'pulso' and (p_score_ms < 0 or p_score_ms > 5000) then raise exception 'invalid score'; end if;
  if r.game = 'latido' and (p_score_ms < 0 or p_score_ms > 1000) then raise exception 'invalid score'; end if;
  if r.game in ('punteria', 'orden', 'colores', 'memoria', 'distinto') and (p_score_ms < 100 or p_score_ms > 5000) then
    raise exception 'invalid score';
  end if;

  insert into public.game_scores (round_id, bill_id, user_id, score_ms)
  values (r.id, r.bill_id, auth.uid(), p_score_ms)
  on conflict (round_id, user_id) do nothing;

  select * into s from public.game_scores where round_id = r.id and user_id = auth.uid();
  return s;
end $$;

revoke execute on function public.create_game_round(uuid, text, text, integer, integer, text) from anon, public;
grant execute on function public.create_game_round(uuid, text, text, integer, integer, text) to authenticated;

revoke execute on function public.flip_round_coin(uuid, text) from anon, public;
grant execute on function public.flip_round_coin(uuid, text) to authenticated;
