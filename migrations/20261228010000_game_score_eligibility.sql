-- Un puntaje solo vale de quien ya estaba en la mesa al crearse la ronda, y solo en la ronda vigente.
-- Sin esto, quien llegaba tarde podía jugar una ronda terminada y llevarse el recargo.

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
  if exists (
    select 1 from public.game_rounds g
    where g.bill_id = r.bill_id and (g.created_at, g.id) > (r.created_at, r.id)
  ) then raise exception 'round superseded'; end if;

  if p_score_ms is null then raise exception 'invalid score'; end if;
  if r.game = 'reflejos' and (p_score_ms < 100 or p_score_ms > 3000) then raise exception 'invalid score'; end if;
  if r.game = 'pulso' and (p_score_ms < 0 or p_score_ms > 5000) then raise exception 'invalid score'; end if;
  if r.game = 'latido' and (p_score_ms < 0 or p_score_ms > 1000) then raise exception 'invalid score'; end if;

  insert into public.game_scores (round_id, bill_id, user_id, score_ms)
  values (r.id, r.bill_id, auth.uid(), p_score_ms)
  on conflict (round_id, user_id) do nothing;

  select * into s from public.game_scores where round_id = r.id and user_id = auth.uid();
  return s;
end $$;
