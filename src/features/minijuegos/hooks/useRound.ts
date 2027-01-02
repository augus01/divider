import { useCallback, useEffect, useRef, useState } from "react";
import { createRound, flipRoundCoin, joinLobby, loadRoundResults, submitRoundScore } from "../api/rounds";
import {
  GAMES,
  normalizeDifficulty,
  playsRound,
  roundDifficulty,
  type CastigoKind,
  type CoinSide,
  type GameDifficulty,
  type GameKind,
  type GameRound,
  type GameScore,
} from "../domain/games";
import { lobbyKey } from "../domain/lobby";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { poll, pollFailure } from "@/shared/poll";
import { MINIGAMES_UI } from "../domain/uiCopy";

export type DraftConfig = {
  game: GameKind;
  difficulty: GameDifficulty;
  kind: CastigoKind;
  pct: number;
  amount: number | null;
  target: string | null;
  ts: number;
};
/** `readyFor` guarda para qué partida confirmó: vacío mientras no marca listo. */
export type LobbyPlayer = { uid: string; name: string; readyFor: string | null; draft: DraftConfig };

const DEFAULT_AMOUNT = 2000;
const DEFAULT_DRAFT: DraftConfig = {
  game: "reflejos",
  difficulty: "normal",
  kind: "none",
  pct: 10,
  amount: DEFAULT_AMOUNT,
  target: null,
  ts: 0,
};
const seenKey = (billId: string) => `divider:ronda:seen:${billId}`;

function normalizeDraft(draft: Partial<DraftConfig> | null | undefined): DraftConfig {
  const game = draft?.game ?? DEFAULT_DRAFT.game;
  return {
    game,
    difficulty: normalizeDifficulty(draft?.difficulty, game),
    kind: draft?.kind ?? DEFAULT_DRAFT.kind,
    pct: draft?.pct ?? DEFAULT_DRAFT.pct,
    amount: draft?.amount === undefined ? DEFAULT_AMOUNT : draft.amount,
    target: draft?.target ?? null,
    ts: draft?.ts ?? 0,
  };
}

function getSeenRoundId(billId: string): string | null {
  try { return sessionStorage.getItem(seenKey(billId)); } catch { return null; }
}
export function markRoundSeen(billId: string, roundId: string) {
  try { sessionStorage.setItem(seenKey(billId), roundId); } catch { /* sin storage */ }
}

type Results = { rounds: GameRound[]; scores: GameScore[] };
/** Últimas rondas conocidas de cada salida, para no volver a cargar al cambiar de pantalla. */
const cache = new Map<string, Results>();
const inFlight = new Map<string, Promise<string | null>>();

/** Trae las rondas desde la salida para que el juego y el ranking abran sin espera. */
export function prefetchRounds(billId: string): Promise<string | null> {
  const active = inFlight.get(billId);
  if (active) return active;
  const run = loadRoundResults(billId)
    .then(({ rounds, scores, error }) => {
      if (error) return failureMessage(error, MINIGAMES_UI[getLocale()].loadGamesError);
      cache.set(billId, { rounds, scores });
      return null;
    })
    .finally(() => { if (inFlight.get(billId) === run) inFlight.delete(billId); });
  inFlight.set(billId, run);
  return run;
}

/**
 * Estado persistente de rondas y puntajes por salida (Postgres + consultas periódicas),
 * más presencia ligera para la sala de espera antes de iniciar.
 * Con `inLobby` en falso solo lee: quien mira una salida cerrada sin ser integrante no entra a la sala.
 */
export function useRound(billId: string, uid: string, name: string, inLobby = true) {
  const [rounds, setRounds] = useState<GameRound[]>(() => cache.get(billId)?.rounds ?? []);
  const [scores, setScores] = useState<GameScore[]>(() => cache.get(billId)?.scores ?? []);
  const [loading, setLoading] = useState(() => !cache.has(billId));
  const [error, setError] = useState<string | null>(null);

  const [readyFor, setReadyFor] = useState<string | null>(null);
  const [myDraft, setMyDraft] = useState<DraftConfig>(DEFAULT_DRAFT);
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);
  const [lobbyLoadedFor, setLobbyLoadedFor] = useState<string | null>(null);
  const lobbyLoaded = lobbyLoadedFor === billId;

  const lobbyRef = useRef<ReturnType<typeof joinLobby<DraftConfig>> | null>(null);
  const version = useRef(0);
  const stateRef = useRef({ readyFor, myDraft });
  stateRef.current = { readyFor, myDraft };

  const load = useCallback(async (signal?: AbortSignal) => {
    const requestVersion = ++version.current;
    const { rounds, scores, error } = await loadRoundResults(billId, signal);
    if (signal?.aborted || requestVersion !== version.current) return true;
    if (error) {
      setError(failureMessage(error, MINIGAMES_UI[getLocale()].loadGamesError));
      setLoading(false);
      return pollFailure(error);
    }
    cache.set(billId, { rounds, scores });
    setError(null);
    setRounds((prev) => JSON.stringify(prev) === JSON.stringify(rounds) ? prev : rounds);
    setScores((prev) => JSON.stringify(prev) === JSON.stringify(scores) ? prev : scores);
    setLoading(false);
    return true;
  }, [billId]);

  useEffect(() => {
    const pendingPrefetch = !cache.has(billId) ? inFlight.get(billId) : undefined;
    const polling = poll(load, 4000, !pendingPrefetch);
    let cancelled = false;
    if (pendingPrefetch) {
      void pendingPrefetch.then((err) => {
        if (cancelled) return;
        const known = cache.get(billId);
        if (known && !err) {
          setError(null);
          setRounds((prev) => JSON.stringify(prev) === JSON.stringify(known.rounds) ? prev : known.rounds);
          setScores((prev) => JSON.stringify(prev) === JSON.stringify(known.scores) ? prev : known.scores);
          setLoading(false);
        } else if (err) {
          setError(err);
          setLoading(false);
        }
      });
    }
    return () => { cancelled = true; version.current++; polling.stop(); };
  }, [billId, load]);

  useEffect(() => {
    if (!inLobby) return;
    setLobbyPlayers([]);
    const lobby = joinLobby<DraftConfig>(billId, {
      me: () => ({ uid, name, readyFor: stateRef.current.readyFor, draft: stateRef.current.myDraft }),
      onSync: (players) => setLobbyPlayers(players.map((p) => ({ ...p, draft: normalizeDraft(p.draft) }))),
      onFresh: (fresh) => { if (fresh) setLobbyLoadedFor((prev) => (prev === billId ? prev : billId)); },
    });
    lobbyRef.current = lobby;
    return () => { lobbyRef.current = null; lobby.stop(); };
  }, [billId, uid, name, inLobby]);

  const trackLobby = useCallback((nextReadyFor: string | null, nextDraft: DraftConfig) => {
    stateRef.current = { readyFor: nextReadyFor, myDraft: nextDraft };
    lobbyRef.current?.refresh();
  }, []);

  const latestRound = rounds[0] ?? null;
  const readyKey = lobbyKey(latestRound?.id);
  const setReady = useCallback((v: boolean) => {
    const next = v ? readyKey : null;
    if (stateRef.current.readyFor === next) return;
    setReadyFor(next);
    trackLobby(next, stateRef.current.myDraft);
  }, [readyKey, trackLobby]);

  const mine: LobbyPlayer = { uid, name, readyFor, draft: myDraft };
  const allLobby = lobbyPlayers.some((p) => p.uid === uid)
    ? lobbyPlayers.map((p) => (p.uid === uid ? mine : p))
    : [...lobbyPlayers, mine];
  const syncedDraft = allLobby.reduce<DraftConfig>(
    (acc, p) => (p.draft?.ts > acc.ts ? normalizeDraft(p.draft) : acc),
    myDraft,
  );
  const castigo: DraftConfig = syncedDraft.ts > 0
    ? syncedDraft
    : latestRound
      ? {
          game: latestRound.game,
          difficulty: roundDifficulty(latestRound),
          kind: latestRound.castigo_kind,
          pct: latestRound.castigo_pct,
          amount: latestRound.castigo_amount ?? DEFAULT_AMOUNT,
          target: latestRound.game === "moneda" ? (latestRound.target_user_id ?? null) : null,
          ts: 0,
        }
      : DEFAULT_DRAFT;

  const setCastigo = useCallback((patch: Partial<Omit<DraftConfig, "ts">>) => {
    const base = stateRef.current.myDraft.ts > 0 ? stateRef.current.myDraft : castigo;
    const mergedGame = patch.game ?? base.game;
    const next: DraftConfig = {
      ...base,
      ...patch,
      difficulty: normalizeDifficulty(patch.difficulty ?? base.difficulty, mergedGame),
      ts: Date.now(),
    };
    setMyDraft(next);
    trackLobby(stateRef.current.readyFor, next);
  }, [castigo, trackLobby]);

  const start = useCallback(async (patch: Partial<Omit<DraftConfig, "ts">> = {}) => {
    const game = patch.game ?? castigo.game;
    const difficulty = normalizeDifficulty(patch.difficulty ?? castigo.difficulty, game);
    const kind = GAMES[game].ranked ? (patch.kind ?? castigo.kind) : "none";
    const pct = patch.pct ?? castigo.pct;
    const amount = patch.amount === undefined ? castigo.amount : patch.amount;
    const target = patch.target === undefined ? castigo.target : patch.target;
    const { round: created, error } = await createRound(billId, { game, difficulty, kind, pct, amount, target });
    if (error || !created) {
      return { round: null as GameRound | null, error: failureMessage(error ?? { message: "" }, MINIGAMES_UI[getLocale()].startError) };
    }
    markRoundSeen(billId, created.id);
    const known = cache.get(billId);
    if (known && !known.rounds.some((x) => x.id === created.id)) cache.set(billId, { ...known, rounds: [created, ...known.rounds] });
    setRounds((prev) => (prev.some((x) => x.id === created.id) ? prev : [created, ...prev]));
    void load();
    return { round: created, error: null as string | null };
  }, [billId, castigo, load]);

  const flipCoin = useCallback(async (roundId: string, choice: CoinSide) => {
    const { round: updated, error } = await flipRoundCoin(roundId, choice);
    if (error || !updated) {
      return { round: null as GameRound | null, error: failureMessage(error ?? { message: "" }, MINIGAMES_UI[getLocale()].flipError) };
    }
    const replace = (list: GameRound[]) => list.map((x) => (x.id === updated.id ? updated : x));
    const known = cache.get(billId);
    if (known) cache.set(billId, { ...known, rounds: replace(known.rounds) });
    setRounds((prev) => replace(prev));
    void load();
    return { round: updated, error: null as string | null };
  }, [billId, load]);

  const submitScore = useCallback(async (roundId: string, ms: number) => {
    const { score: saved, error } = await submitRoundScore(roundId, ms);
    if (error || !saved) {
      return { score: null as GameScore | null, error: failureMessage(error ?? { message: "" }, MINIGAMES_UI[getLocale()].saveScoreError) };
    }
    const known = cache.get(billId);
    if (known) cache.set(billId, { ...known, scores: [...known.scores.filter((s) => s.round_id !== saved.round_id || s.user_id !== saved.user_id), saved] });
    setScores((prev) => {
      const idx = prev.findIndex((s) => s.round_id === saved.round_id && s.user_id === saved.user_id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [...prev, saved];
    });
    void load();
    return { score: saved, error: null as string | null };
  }, [billId, load]);

  const myScore = useCallback(
    (roundId: string | null | undefined) => (roundId ? scores.find((s) => s.round_id === roundId && s.user_id === uid) ?? null : null),
    [scores, uid],
  );

  const refreshLobby = useCallback(() => {
    lobbyRef.current?.refresh();
  }, []);

  const syncLobby = useCallback(async (): Promise<LobbyPlayer[] | null> => {
    const synced = await lobbyRef.current?.sync();
    if (!synced) return null;
    const mapped: LobbyPlayer[] = synced.map((p) => ({ ...p, draft: normalizeDraft(p.draft) }));
    return mapped.some((p) => p.uid === uid)
      ? mapped
      : [...mapped, { uid, name, readyFor: stateRef.current.readyFor, draft: stateRef.current.myDraft }];
  }, [uid, name]);

  return {
    rounds,
    scores,
    latestRound,
    loading,
    error,
    reload: load,
    refreshLobby,
    syncLobby,
    lobbyLoaded,
    players: allLobby,
    castigo,
    game: castigo.game,
    difficulty: castigo.difficulty,
    setCastigo,
    readyKey,
    uid,
    ready: readyFor === readyKey,
    setReady,
    start,
    flipCoin,
    submitScore,
    myScore,
  };
}

/** Si el anfitrión inició una ronda nueva, los invitados entran solos al juego. */
export function useFollowHost(r: ReturnType<typeof useRound>, billId: string, go: (p: string) => void, {
  enabled = true, joinedAt,
}: { enabled?: boolean; joinedAt?: string } = {}) {
  const latest = r.latestRound;
  const alreadyScored = latest ? r.myScore(latest.id) != null : false;
  useEffect(() => {
    if (!enabled || !latest || alreadyScored || !playsRound(r.uid, joinedAt, latest)) return;
    const seen = getSeenRoundId(billId);
    if (seen === latest.id) return;
    const ageMs = Date.now() - Date.parse(latest.created_at);
    if (ageMs >= 0 && ageMs < 10 * 60_000) {
      markRoundSeen(billId, latest.id);
      go(`/b/${billId}/reflejos`);
    }
  }, [enabled, latest, alreadyScored, r.uid, joinedAt, billId, go]);
}
