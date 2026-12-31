import type { Member } from "@/features/cuenta";
import { isChanceGame, playsRound, type ChanceGame, type CoinSide, type GameKind, type GameRound, type GameScore } from "./games";

export type DemoMemberKey = "cata" | "benja" | "sofi";
export type TimedGame = Exclude<GameKind, ChanceGame>;

export const DEMO_GAME_MEMBERS: readonly { key: DemoMemberKey; userId: string; name: string }[] = [
  { key: "cata", userId: "demo:cata", name: "Cata" },
  { key: "benja", userId: "demo:benja", name: "Benja" },
  { key: "sofi", userId: "demo:sofi", name: "Sofi" },
];

/** Rangos creíbles de desempeño humano por minijuego (todos dentro de `GAMES[g].min..max`). */
export const DEMO_SCORE_RANGES: Record<TimedGame, readonly [number, number]> = {
  reflejos: [220, 460],
  pulso: [80, 540],
  latido: [35, 140],
  punteria: [420, 880],
  orden: [520, 1050],
  colores: [620, 1250],
  memoria: [750, 1450],
  distinto: [680, 1380],
};

export function demoKeyOfUserId(userId: string | null | undefined): DemoMemberKey | null {
  return DEMO_GAME_MEMBERS.find((m) => m.userId === userId)?.key ?? null;
}

export function generateDemoScore(game: TimedGame, rng: () => number = Math.random): number {
  const [min, max] = DEMO_SCORE_RANGES[game];
  const sample = Math.min(0.999999, Math.max(0, rng()));
  return min + Math.floor(sample * (max - min + 1));
}

export function pickDemoCoinChoice(rng: () => number = Math.random): CoinSide {
  return rng() < 0.5 ? "cara" : "sello";
}

/** Amigos simulados que todavía no figuran listos en el lobby para la ronda actual. */
export function pendingDemoLobbyMembers(
  players: readonly { uid: string; readyFor: string | null }[],
  readyKey: string,
): DemoMemberKey[] {
  return DEMO_GAME_MEMBERS
    .filter((friend) => {
      const present = players.find((p) => p.uid === friend.userId);
      return !present || present.readyFor !== readyKey;
    })
    .map((friend) => friend.key);
}

/** Siguiente amigo simulado que todavía no figura listo en el lobby para la ronda actual. */
export function nextDemoLobbyMember(
  players: readonly { uid: string; readyFor: string | null }[],
  readyKey: string,
): DemoMemberKey | null {
  return pendingDemoLobbyMembers(players, readyKey)[0] ?? null;
}

/** Amigos simulados que participan en la ronda activa y aún no registran puntaje. */
export function pendingDemoScorers(
  round: GameRound | null,
  scores: readonly GameScore[],
  members: readonly Member[],
): DemoMemberKey[] {
  if (!round || isChanceGame(round.game)) return [];
  const scored = new Set(scores.filter((s) => s.round_id === round.id).map((s) => s.user_id));
  const memberById = new Map(members.map((m) => [m.user_id, m]));
  const result: DemoMemberKey[] = [];
  for (const friend of DEMO_GAME_MEMBERS) {
    const member = memberById.get(friend.userId);
    if (!member || !member.is_simulated) continue;
    if (!playsRound(friend.userId, member.joined_at, round)) continue;
    if (!scored.has(friend.userId)) result.push(friend.key);
  }
  return result;
}

export function needsDemoCoinFlip(round: GameRound | null, members: readonly Member[]): boolean {
  if (!round || round.game !== "moneda" || round.coin_result || !round.target_user_id) return false;
  const target = members.find((m) => m.user_id === round.target_user_id);
  return Boolean(target?.is_simulated && demoKeyOfUserId(target.user_id));
}
