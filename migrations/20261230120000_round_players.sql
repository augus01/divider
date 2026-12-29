-- Una ronda la juegan quienes estaban en la sala al partir: quien cerró la pestaña o perdió la conexión
-- deja de tener presencia a los 15 segundos y ya no la traba. Las rondas anteriores quedan sin lista
-- y siguen contando a todos los integrantes.

alter table public.game_rounds add column player_ids text[];

create or replace function public.create_game_round(
  p_bill_id uuid,
  p_game text,
  p_castigo_kind text default 'none',
  p_castigo_pct integer default 10
)
returns public.game_rounds language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  v_kind text;
  v_pct integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_host(p_bill_id) then raise exception 'not host'; end if;
  if p_game is null or p_game not in ('reflejos', 'pulso', 'latido', 'punteria', 'orden', 'colores', 'memoria', 'distinto') then
    raise exception 'invalid game';
  end if;

  v_kind := case when p_game = 'latido' then 'none' else coalesce(p_castigo_kind, 'none') end;
  if v_kind not in ('none', 'recargo') then raise exception 'invalid castigo'; end if;

  v_pct := coalesce(p_castigo_pct, 10);
  if v_pct not in (5, 10, 15, 20) then raise exception 'invalid pct'; end if;

  insert into public.game_rounds (bill_id, game, castigo_kind, castigo_pct, created_by, player_ids)
  values (p_bill_id, p_game, v_kind, v_pct, auth.uid(), array(
    select m.user_id from public.bill_members m
    where m.bill_id = p_bill_id and (m.user_id = auth.uid() or exists (
      select 1 from public.lobby_presence p
      where p.bill_id = m.bill_id and p.user_id = m.user_id and p.expires_at > now()
    ))
    order by m.user_id
  ))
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
