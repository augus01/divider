import { supabase } from "@/infrastructure/supabase";
import type { CastigoKind, GameKind, GameRound, GameScore } from "../domain/games";

export async function loadRoundResults(billId: string) {
  const [rounds, scores] = await Promise.all([
    supabase.from("game_rounds").select("*").eq("bill_id", billId).order("created_at", { ascending: false }),
    supabase.from("game_scores").select("*").eq("bill_id", billId).order("created_at", { ascending: true }),
  ]);
  return {
    rounds: (rounds.data ?? []) as GameRound[],
    scores: (scores.data ?? []) as GameScore[],
    error: rounds.error ?? scores.error,
  };
}

/** Avisa cuando cambian las rondas o los puntajes. Devuelve la función que cierra el canal. */
export function subscribeToRounds(billId: string, onChange: () => void) {
  const filter = `bill_id=eq.${billId}`;
  const channel = supabase
    .channel(`games:${billId}`, { config: { postgres_changes_options: { wait: true } } })
    .on("postgres_changes", { event: "*", schema: "public", table: "game_rounds", filter }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "game_scores", filter }, onChange)
    .subscribe((status) => { if (status === "SUBSCRIBED") onChange(); });
  return () => { void supabase.removeChannel(channel); };
}

/** Presencia de la mesa antes de iniciar: `me` da el estado propio al conectar y `onSync` recibe el de todos. */
export function joinLobby<Player extends Record<string, unknown>>(
  billId: string, uid: string, { me, onSync }: { me: () => Player; onSync: (players: Player[]) => void },
) {
  const channel = supabase.channel(`ronda:${billId}`, { config: { presence: { key: uid } } });
  channel.on("presence", { event: "sync" }, () => {
    const state = channel.presenceState<Player>();
    onSync(Object.values(state).flatMap((metas) => metas.slice(-1)));
  }).subscribe((status) => {
    if (status === "SUBSCRIBED") void channel.track(me());
  });
  return {
    track: (player: Player) => { void channel.track(player); },
    leave: () => { void supabase.removeChannel(channel); },
  };
}

export async function createRound(billId: string, { game, kind, pct }: { game: GameKind; kind: CastigoKind; pct: number }) {
  const { data, error } = await supabase.rpc("create_game_round", {
    p_bill_id: billId, p_game: game, p_castigo_kind: kind, p_castigo_pct: pct,
  });
  return { round: data as GameRound | null, error };
}

export async function submitRoundScore(roundId: string, ms: number) {
  const { data, error } = await supabase.rpc("submit_game_score", { p_round_id: roundId, p_score_ms: ms });
  return { score: data as GameScore | null, error };
}
