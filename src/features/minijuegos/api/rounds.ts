import { readRows, rpc } from "@/infrastructure/http";
import { poll, pollFailure } from "@/shared/poll";
import type { CastigoKind, CoinSide, GameDifficulty, GameKind, GameRound, GameScore } from "../domain/games";

export async function loadRoundResults(billId: string, signal?: AbortSignal) {
  const bill_id = `eq.${billId}`;
  const [rounds, scores] = await Promise.all([
    readRows<GameRound>("game_rounds", { bill_id, order: "created_at.desc,id" }, signal),
    readRows<GameScore>("game_scores", { bill_id, order: "created_at,round_id,user_id" }, signal),
  ]);
  const retryAfterMs = Math.max(rounds.error?.retryAfterMs ?? 0, scores.error?.retryAfterMs ?? 0);
  const error = rounds.error ?? scores.error;
  return {
    rounds: rounds.data ?? [],
    scores: scores.data ?? [],
    error: error && retryAfterMs > 0 ? { ...error, retryAfterMs } : error,
  };
}

type Presence<Draft> = { uid: string; name: string; readyFor: string | null; draft: Draft };
type PresenceRow<Draft> = { user_id: string; ready_for: string | null; draft: Draft; member: { name: string } | null };

export function joinLobby<Draft>(
  billId: string,
  { me, onSync, onFresh }: {
    me: () => Presence<Draft>;
    onSync: (players: Presence<Draft>[]) => void;
    onFresh?: (fresh: boolean) => void;
  },
) {
  let previous = "";
  type Snapshot = { players: Presence<Draft>[] | null; retry: boolean | number };

  async function snapshot(signal?: AbortSignal): Promise<Snapshot | null> {
    const { readyFor, draft } = me();
    const beat = await rpc("heartbeat_lobby", { p_bill_id: billId, p_ready_for: readyFor, p_draft: draft }, signal);
    if (signal?.aborted) return null;
    if (beat.error) {
      onFresh?.(false);
      return { players: null, retry: pollFailure(beat.error) };
    }
    const presence = await readRows<PresenceRow<Draft>>("lobby_presence", {
      select: "user_id,ready_for,draft,member:bill_members(name)", bill_id: `eq.${billId}`, order: "user_id",
    }, signal);
    if (signal?.aborted) return null;
    if (presence.error) {
      onFresh?.(false);
      return { players: null, retry: pollFailure(presence.error) };
    }
    const players = presence.data.flatMap(({ member, user_id, ready_for, draft }) =>
      member ? [{ uid: user_id, name: member.name, readyFor: ready_for, draft }] : [],
    );
    const next = JSON.stringify(presence.data);
    if (next !== previous) {
      previous = next;
      onSync(players);
    }
    onFresh?.(true);
    return { players, retry: true };
  }

  const polling = poll(async (signal) => {
    const current = await snapshot(signal);
    if (!current) return false;
    return current.players === null ? current.retry : true;
  }, 3000);

  return {
    refresh: () => polling.refresh(),
    async sync() {
      const current = await snapshot();
      return current?.players ?? null;
    },
    stop: () => {
      polling.stop();
      const current = me();
      if (current.readyFor !== null) {
        void rpc("heartbeat_lobby", { p_bill_id: billId, p_ready_for: null, p_draft: current.draft });
      }
    },
  };
}

export type CreateRoundInput = {
  game: GameKind;
  difficulty?: GameDifficulty;
  kind: CastigoKind;
  pct: number;
  amount?: number | null;
  target?: string | null;
};

export async function createRound(billId: string, { game, difficulty = "normal", kind, pct, amount = null, target = null }: CreateRoundInput) {
  const { data, error } = await rpc<GameRound>("create_game_round", {
    p_bill_id: billId,
    p_game: game,
    p_castigo_kind: kind,
    p_castigo_pct: pct,
    p_castigo_amount: kind === "monto" ? amount : null,
    p_target_user_id: game === "moneda" ? target : null,
    p_difficulty: difficulty,
  });
  return { round: data, error };
}

export async function flipRoundCoin(roundId: string, choice: CoinSide) {
  const { data, error } = await rpc<GameRound>("flip_round_coin", { p_round_id: roundId, p_choice: choice });
  return { round: data, error };
}

export async function submitRoundScore(roundId: string, ms: number) {
  const { data, error } = await rpc<GameScore>("submit_game_score", { p_round_id: roundId, p_score_ms: ms });
  return { score: data, error };
}

export function demoLobbyReady(billId: string, memberKey: "cata" | "benja" | "sofi", readyFor: string, draft: object) {
  return rpc<boolean>("demo_lobby_ready", {
    p_bill_id: billId,
    p_member_key: memberKey,
    p_ready_for: readyFor,
    p_draft: draft,
  });
}

export function demoSubmitScore(roundId: string, memberKey: "cata" | "benja" | "sofi", scoreMs: number) {
  return rpc<GameScore>("demo_submit_score", {
    p_round_id: roundId,
    p_member_key: memberKey,
    p_score_ms: scoreMs,
  });
}

export function demoFlipCoin(roundId: string, choice: CoinSide) {
  return rpc<GameRound>("demo_flip_coin", {
    p_round_id: roundId,
    p_choice: choice,
  });
}
