-- Nivel de dificultad por ronda, rangos de puntaje por nivel y límite de peticiones para minijuegos.

alter table public.game_rounds
  add column difficulty text not null default 'normal'
  constraint game_rounds_difficulty_check check (difficulty in ('normal', 'dificil'));

alter table public.game_scores drop constraint if exists game_scores_score_ms_check;
alter table public.game_scores
  add constraint game_scores_score_ms_check check (score_ms >= 0 and score_ms <= 9000);

alter table private.guest_rate_limits drop constraint if exists guest_rate_limits_action_check;
alter table private.guest_rate_limits
  add constraint guest_rate_limits_action_check
    check (action in ('create', 'join', 'demo', 'claim', 'game'));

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
    when 'game' then 60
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

drop function if exists public.create_game_round(uuid, text, text, integer, integer, text);

create function public.create_game_round(
  p_bill_id uuid,
  p_game text,
  p_castigo_kind text default 'none',
  p_castigo_pct integer default 10,
  p_castigo_amount integer default null,
  p_target_user_id text default null,
  p_difficulty text default 'normal'
)
returns public.game_rounds language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  v_kind text;
  v_pct integer;
  v_amount integer;
  v_target text;
  v_difficulty text;
  v_players text[];
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_host(p_bill_id) then raise exception 'not host'; end if;
  if p_game is null or p_game not in (
    'reflejos', 'pulso', 'latido', 'punteria', 'orden', 'colores', 'memoria', 'distinto', 'ruleta', 'moneda'
  ) then
    raise exception 'invalid game';
  end if;

  v_difficulty := coalesce(p_difficulty, 'normal');
  if v_difficulty not in ('normal', 'dificil') then
    raise exception 'invalid difficulty';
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
    v_difficulty := 'normal';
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
    bill_id, game, difficulty, castigo_kind, castigo_pct, castigo_amount, target_user_id, created_by, player_ids
  )
  values (p_bill_id, p_game, v_difficulty, v_kind, v_pct, v_amount, v_target, auth.uid(), v_players)
  returning * into r;
  return r;
end $$;

create or replace function public.submit_game_score(p_round_id uuid, p_score_ms integer)
returns public.game_scores language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  s public.game_scores;
  v_joined_at timestamptz;
  v_min integer;
  v_max integer;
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

  case r.game
    when 'reflejos' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 6000 else 5000 end;
    when 'pulso' then
      v_min := 0;
      v_max := case when r.difficulty = 'dificil' then 9000 else 5000 end;
    when 'latido' then
      v_min := 0;
      v_max := case when r.difficulty = 'dificil' then 1500 else 1000 end;
    when 'punteria' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 6000 else 5000 end;
    when 'orden' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 6000 else 5000 end;
    when 'colores' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 6000 else 5000 end;
    when 'memoria' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 8000 else 6000 end;
    when 'distinto' then
      v_min := 100;
      v_max := case when r.difficulty = 'dificil' then 8000 else 5000 end;
    else
      raise exception 'invalid game';
  end case;

  if p_score_ms < v_min or p_score_ms > v_max then
    raise exception 'invalid score';
  end if;

  insert into public.game_scores (round_id, bill_id, user_id, score_ms)
  values (r.id, r.bill_id, auth.uid(), p_score_ms)
  on conflict (round_id, user_id) do nothing;

  select * into s from public.game_scores where round_id = r.id and user_id = auth.uid();
  return s;
end $$;

revoke execute on function public.create_game_round(uuid, text, text, integer, integer, text, text) from anon, public;
grant execute on function public.create_game_round(uuid, text, text, integer, integer, text, text) to authenticated;
