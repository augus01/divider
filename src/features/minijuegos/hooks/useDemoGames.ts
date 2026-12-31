import { useEffect, useRef } from "react";
import type { Member } from "@/features/cuenta";
import { demoFlipCoin, demoLobbyReady, demoSubmitScore } from "../api/rounds";
import {
  DEMO_GAME_MEMBERS,
  generateDemoScore,
  needsDemoCoinFlip,
  pendingDemoLobbyMembers,
  pendingDemoScorers,
  pickDemoCoinChoice,
  type TimedGame,
} from "../domain/demoGames";
import { isChanceGame, type GameRound, type GameScore } from "../domain/games";
import type { DraftConfig, LobbyPlayer } from "./useRound";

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

/** Hace que Cata, Benja y Sofi den «Listo» de inmediato en el lobby y jueguen rondas en salidas demo. */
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
  const lobbyInFlight = useRef(false);
  const lobbyRetry = useRef(false);
  const mounted = useRef(true);
  const roundInFlight = useRef(false);
  const refs = useRef({ reloadTable, reloadRounds, refreshLobby, draft, members, players, readyKey });
  refs.current = { reloadTable, reloadRounds, refreshLobby, draft, members, players, readyKey };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const missingLobby = isHostDemo && mode === "lobby" && readyKey
    ? pendingDemoLobbyMembers(players, readyKey)
    : [];
  const missingLobbyKey = missingLobby.join(",");
  const hasMissingSimulatedMember = DEMO_GAME_MEMBERS.some(
    (friend) => !members.some((m) => m.user_id === friend.userId),
  );

  // En el lobby de demo, suma y marca «Listo» a Cata, Benja y Sofi en paralelo apenas abre.
  useEffect(() => {
    if (!isHostDemo || mode !== "lobby" || !readyKey || !missingLobbyKey) return;

    async function syncMissing() {
      if (!mounted.current) return;
      if (lobbyInFlight.current) {
        lobbyRetry.current = true;
        return;
      }
      const currentReadyKey = refs.current.readyKey;
      const toReady = pendingDemoLobbyMembers(refs.current.players, currentReadyKey);
      if (!toReady.length) return;
      const needsTableReload = DEMO_GAME_MEMBERS.some(
        (friend) => !refs.current.members.some((m) => m.user_id === friend.userId),
      );
      lobbyInFlight.current = true;
      lobbyRetry.current = false;
      try {
        const results = await Promise.all(
          toReady.map((key) => demoLobbyReady(billId, key, currentReadyKey, refs.current.draft ?? {})),
        );
        if (mounted.current && results.some(({ error }) => !error)) {
          refs.current.refreshLobby?.();
          if (needsTableReload && refs.current.reloadTable) await refs.current.reloadTable();
        }
      } finally {
        lobbyInFlight.current = false;
      }
      if (mounted.current && (lobbyRetry.current || refs.current.readyKey !== currentReadyKey)) {
        lobbyRetry.current = false;
        void syncMissing();
      }
    }

    void syncMissing();
  }, [billId, isHostDemo, mode, readyKey, missingLobbyKey, hasMissingSimulatedMember]);

  // Mantiene vigente la presencia de los 3 simulados mientras el anfitrión sigue en el lobby.
  useEffect(() => {
    if (!isHostDemo || mode !== "lobby" || !readyKey || missingLobbyKey !== "") return;
    let cancelled = false;
    const id = window.setInterval(() => {
      if (cancelled || lobbyInFlight.current) return;
      lobbyInFlight.current = true;
      void (async () => {
        try {
          await Promise.all(
            DEMO_GAME_MEMBERS.map((friend) => demoLobbyReady(billId, friend.key, readyKey, refs.current.draft ?? {})),
          );
          if (!cancelled) refs.current.refreshLobby?.();
        } finally {
          lobbyInFlight.current = false;
        }
      })();
    }, LOBBY_KEEPALIVE_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [billId, isHostDemo, mode, readyKey, missingLobbyKey]);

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
      if (cancelled || roundInFlight.current) return;
      roundInFlight.current = true;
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
          roundInFlight.current = false;
        }
      })();
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isHostDemo, mode, roundId, roundGame, nextScorer, shouldFlip]);
}
