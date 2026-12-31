import { useEffect, useRef } from "react";
import type { Member } from "@/features/cuenta";
import { demoFlipCoin, demoLobbyReady, demoSubmitScore } from "../api/rounds";
import {
  DEMO_GAME_MEMBERS,
  generateDemoScore,
  needsDemoCoinFlip,
  nextDemoLobbyMember,
  pendingDemoScorers,
  pickDemoCoinChoice,
  type TimedGame,
} from "../domain/demoGames";
import { isChanceGame, type GameRound, type GameScore } from "../domain/games";
import type { DraftConfig, LobbyPlayer } from "./useRound";

const LOBBY_STEP_MS = 450;
const LOBBY_KEEPALIVE_MS = 18_000;
const SCORE_STEP_MS = 650;
const COIN_FLIP_DELAY_MS = 850;

type Options = {
  billId: string;
  isHostDemo: boolean;
  mode: "lobby" | "round";
  members: readonly Member[];
  players?: readonly LobbyPlayer[];
  readyKey?: string;
  draft?: DraftConfig;
  latestRound: GameRound | null;
  scores: readonly GameScore[];
  reloadTable?: () => Promise<void>;
  reloadRounds: () => Promise<unknown>;
  refreshLobby?: () => void;
};

/** Hace que Cata, Benja y Sofi den «Listo» en el lobby y jueguen rondas en salidas demo. */
export function useDemoGames({
  billId,
  isHostDemo,
  mode,
  members,
  players = [],
  readyKey = "",
  draft,
  latestRound,
  scores,
  reloadTable,
  reloadRounds,
  refreshLobby,
}: Options) {
  const inFlight = useRef(false);
  const refs = useRef({ reloadTable, reloadRounds, refreshLobby, draft });
  refs.current = { reloadTable, reloadRounds, refreshLobby, draft };

  const nextLobbyMember = isHostDemo && mode === "lobby" && readyKey
    ? nextDemoLobbyMember(players, readyKey)
    : null;
  const hasMissingSimulatedMember = DEMO_GAME_MEMBERS.some(
    (friend) => !members.some((m) => m.user_id === friend.userId),
  );

  // En el lobby de demo, suma y marca «Listo» a Cata, Benja y Sofi uno tras otro.
  useEffect(() => {
    if (!isHostDemo || mode !== "lobby" || !readyKey || !nextLobbyMember) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || inFlight.current) return;
      inFlight.current = true;
      void (async () => {
        try {
          const { error } = await demoLobbyReady(billId, nextLobbyMember, readyKey, refs.current.draft ?? {});
          if (!error && !cancelled) {
            if (hasMissingSimulatedMember && refs.current.reloadTable) await refs.current.reloadTable();
            refs.current.refreshLobby?.();
          }
        } finally {
          inFlight.current = false;
        }
      })();
    }, LOBBY_STEP_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [billId, isHostDemo, mode, readyKey, nextLobbyMember, hasMissingSimulatedMember]);

  // Mantiene vigente la presencia de los 3 simulados mientras el anfitrión sigue en el lobby.
  useEffect(() => {
    if (!isHostDemo || mode !== "lobby" || !readyKey || nextLobbyMember !== null) return;
    let cancelled = false;
    const id = window.setInterval(() => {
      if (cancelled || inFlight.current) return;
      inFlight.current = true;
      void (async () => {
        try {
          for (const friend of DEMO_GAME_MEMBERS) {
            if (cancelled) break;
            await demoLobbyReady(billId, friend.key, readyKey, refs.current.draft ?? {});
          }
          if (!cancelled) refs.current.refreshLobby?.();
        } finally {
          inFlight.current = false;
        }
      })();
    }, LOBBY_KEEPALIVE_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [billId, isHostDemo, mode, readyKey, nextLobbyMember]);

  const pending = isHostDemo && mode === "round" ? pendingDemoScorers(latestRound, scores, members) : [];
  const nextScorer = pending[0] ?? null;
  const shouldFlip = isHostDemo && mode === "round" && needsDemoCoinFlip(latestRound, members);
  const roundId = latestRound?.id ?? null;
  const roundGame = latestRound?.game ?? null;

  // En una ronda activa de demo, los simulados envían puntajes humanos o lanzan la moneda.
  useEffect(() => {
    if (!isHostDemo || mode !== "round" || !roundId || !roundGame) return;
    if (!nextScorer && !shouldFlip) return;
    let cancelled = false;
    const delay = shouldFlip ? COIN_FLIP_DELAY_MS : SCORE_STEP_MS;
    const timer = window.setTimeout(() => {
      if (cancelled || inFlight.current) return;
      inFlight.current = true;
      void (async () => {
        try {
          if (shouldFlip) {
            const { error } = await demoFlipCoin(roundId, pickDemoCoinChoice());
            if (!error && !cancelled) await refs.current.reloadRounds();
          } else if (nextScorer && !isChanceGame(roundGame)) {
            const score = generateDemoScore(roundGame as TimedGame);
            const { error } = await demoSubmitScore(roundId, nextScorer, score);
            if (!error && !cancelled) await refs.current.reloadRounds();
          }
        } finally {
          inFlight.current = false;
        }
      })();
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isHostDemo, mode, roundId, roundGame, nextScorer, shouldFlip]);
}
