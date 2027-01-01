import type { Member } from "@/features/cuenta";

export type CastigoKind = "none" | "recargo" | "monto";
export type CoinSide = "cara" | "sello";
export type GameDifficulty = "normal" | "dificil";
export type BoardGame = "punteria" | "orden" | "colores" | "memoria" | "distinto";
export type ChanceGame = "ruleta" | "moneda";
export type GameKind = "reflejos" | "pulso" | "latido" | BoardGame | ChanceGame;

export type ScoreBounds = { min: number; max: number };

export type GameRound = {
  id: string;
  bill_id: string;
  game: GameKind;
  /** Nivel de la ronda. Rondas antiguas sin columna se tratan como `normal`. */
  difficulty?: GameDifficulty | null;
  castigo_kind: CastigoKind;
  castigo_pct: number;
  /** Monto fijo del recargo en moneda de la salida cuando `castigo_kind === "monto"`. */
  castigo_amount?: number | null;
  /** En `ruleta`: ganador sorteado. En `moneda`: retador que lanza. */
  target_user_id?: string | null;
  /** Lado elegido por el retador en `moneda`. */
  coin_choice?: CoinSide | null;
  /** Lado obtenido en el lanzamiento de `moneda`. */
  coin_result?: CoinSide | null;
  created_by: string;
  created_at: string;
  /** Quienes estaban en la sala al partir. Sin lista (rondas antiguas) juegan todos los integrantes. */
  player_ids?: string[] | null;
};

export type GameScore = {
  round_id: string;
  bill_id: string;
  user_id: string;
  score_ms: number;
  created_at: string;
};

export type GameMeta = {
  t: string;
  d: string;
  hardD?: string;
  unit: string;
  max: number;
  min: number;
  bounds: Record<GameDifficulty, ScoreBounds>;
  ranked: boolean;
  chance?: true;
};

export const DIFFICULTY_LABEL: Record<GameDifficulty, string> = {
  normal: "Normal",
  dificil: "Difícil",
};

const meta = (
  t: string,
  d: string,
  unit: string,
  normal: ScoreBounds,
  dificil: ScoreBounds,
  ranked: boolean,
  extra: { hardD?: string; chance?: true } = {},
): GameMeta => ({
  t, d, unit, min: normal.min, max: normal.max, bounds: { normal, dificil }, ranked, ...extra,
});

export const GAMES: Record<GameKind, GameMeta> = {
  reflejos: meta("Reflejos", "Toca lo más rápido posible cuando aparece la señal. Adelantarse suma 300 ms", "ms", { min: 100, max: 5000 }, { min: 100, max: 6000 }, true, {
    hardD: "Espera más larga (hasta 6 s) y señales falsas que no cuentan. Cada error suma 300 ms",
  }),
  pulso: meta("Pulso", "Para el reloj en los 5 segundos exactos, a ciegas", "ms de error", { min: 0, max: 5000 }, { min: 0, max: 9000 }, true, {
    hardD: "Objetivo distinto en cada ronda (entre 4 y 9 s) y el reloj se oculta a los 0,5 s",
  }),
  latido: meta("Latido grupal", "Todos tocan al ritmo. Nadie pierde ni hay recargo", "ms de desfase", { min: 0, max: 1000 }, { min: 0, max: 1500 }, false, {
    hardD: "El ritmo acelera a mitad y el pulso visual se apaga en los últimos 3 toques. Sigue sin recargo",
  }),
  punteria: meta("Puntería", "Toca los 10 blancos apenas aparecen", "ms por blanco", { min: 100, max: 5000 }, { min: 100, max: 6000 }, true, {
    hardD: "Blancos más chicos que desaparecen en 1,2 s si no los tocas; los últimos 3 se mueven",
  }),
  orden: meta("Orden", "Toca los números del 1 al 12 en orden, lo más rápido posible", "ms por número", { min: 100, max: 5000 }, { min: 100, max: 6000 }, true, {
    hardD: "16 números en cuadrícula 4×4 y se tocan al revés, del 16 al 1",
  }),
  colores: meta("Colores", "Toca el color en que está escrita la palabra, no lo que dice", "ms por palabra", { min: 100, max: 5000 }, { min: 100, max: 6000 }, true, {
    hardD: "12 palabras y a mitad de la ronda la regla cambia a tocar lo que dice la palabra",
  }),
  memoria: meta("Memoria", "Da vuelta las cartas y encuentra los 6 pares. Cada error suma 500 ms", "ms por carta", { min: 100, max: 6000 }, { min: 100, max: 8000 }, true, {
    hardD: "8 pares con vistazo más breve (400 ms) y 500 ms de castigo por cada error",
  }),
  distinto: meta("El distinto", "Encuentra el cuadro de otro tono en 6 tableros", "ms por tablero", { min: 100, max: 5000 }, { min: 100, max: 8000 }, true, {
    hardD: "8 tableros que llegan hasta 6×6 con diferencias de tono mucho más sutiles",
  }),
  ruleta: meta("Ruleta", "Gira la ruleta y una persona del grupo no paga su parte", "", { min: 0, max: 0 }, { min: 0, max: 0 }, false, { chance: true }),
  moneda: meta("Cara o sello", "Una persona se la juega: si acierta no paga, si falla paga doble", "", { min: 0, max: 0 }, { min: 0, max: 0 }, false, { chance: true }),
};

export const GAME_KINDS = Object.keys(GAMES) as GameKind[];

export const isChanceGame = (game: GameKind): game is ChanceGame => Boolean(GAMES[game].chance);

export const normalizeDifficulty = (difficulty: GameDifficulty | null | undefined, game?: GameKind): GameDifficulty =>
  game && isChanceGame(game) ? "normal" : difficulty === "dificil" ? "dificil" : "normal";

export const roundDifficulty = (round: Pick<GameRound, "difficulty" | "game">): GameDifficulty =>
  normalizeDifficulty(round.difficulty, round.game);

export const gameDescription = (game: GameKind, difficulty: GameDifficulty = "normal"): string =>
  difficulty === "dificil" && GAMES[game].hardD ? GAMES[game].hardD : GAMES[game].d;

export const scoreRange = (game: GameKind, difficulty: GameDifficulty = "normal"): ScoreBounds =>
  GAMES[game].bounds[normalizeDifficulty(difficulty, game)];

export const coinWon = (round: Pick<GameRound, "game" | "coin_choice" | "coin_result">): boolean | null =>
  round.game === "moneda" && round.coin_choice && round.coin_result ? round.coin_choice === round.coin_result : null;

/** Valida que el tiempo sea plausible para el juego y nivel (fuera de rango no cuenta). */
export const plausible = (g: GameKind, ms: number | null | undefined, difficulty: GameDifficulty = "normal"): ms is number => {
  if (isChanceGame(g) || ms == null || !Number.isFinite(ms)) return false;
  const { min, max } = scoreRange(g, difficulty);
  return ms >= min && ms <= max;
};

export const wasMemberAtRound = (joinedAt: string | undefined, round: GameRound): boolean =>
  !joinedAt || Date.parse(joinedAt) <= Date.parse(round.created_at);

/** Juega la ronda quien ya era integrante y estaba en la sala cuando partió. */
export const playsRound = (uid: string, joinedAt: string | undefined, round: GameRound): boolean =>
  wasMemberAtRound(joinedAt, round) && (!round.player_ids || round.player_ids.includes(uid));

export type LeaderboardEntry = {
  uid: string;
  name: string;
  ms: number;
  rank: number;
  createdAt: string;
};

export type RoundLeaderboard = {
  done: LeaderboardEntry[];
  pending: { uid: string; name: string }[];
  allDone: boolean;
  winners: LeaderboardEntry[];
  tiedLast: LeaderboardEntry[];
  avgMs: number;
  syncPct: number;
};

function computeChanceLeaderboard(round: GameRound, members: Member[]): RoundLeaderboard {
  const players = members
    .filter((m) => playsRound(m.user_id, m.joined_at, round))
    .sort((a, b) => a.user_id.localeCompare(b.user_id));
  const target = players.find((m) => m.user_id === round.target_user_id);

  if (round.game === "moneda" && !round.coin_result) {
    return { done: [], pending: players.map((m) => ({ uid: m.user_id, name: m.name })), allDone: false, winners: [], tiedLast: [], avgMs: 0, syncPct: 0 };
  }
  if (!target || players.length < 2) {
    return { done: [], pending: [], allDone: false, winners: [], tiedLast: [], avgMs: 0, syncPct: 0 };
  }

  const targetWins = round.game === "ruleta" || coinWon(round) === true;
  const ordered = [target, ...players.filter((m) => m.user_id !== target.user_id)];
  const done: LeaderboardEntry[] = ordered.map((m) => {
    const isTarget = m.user_id === target.user_id;
    const isWinner = isTarget ? targetWins : !targetWins;
    return { uid: m.user_id, name: m.name, ms: 0, rank: isWinner ? 1 : 2, createdAt: round.created_at };
  });
  return { done, pending: [], allDone: true, winners: done.filter((d) => d.rank === 1), tiedLast: [], avgMs: 0, syncPct: 0 };
}

/** Calcula el ranking de una ronda a partir de los puntajes guardados y los miembros de la salida. */
export function computeLeaderboard(
  round: GameRound,
  scores: GameScore[],
  members: Member[],
): RoundLeaderboard {
  if (isChanceGame(round.game)) return computeChanceLeaderboard(round, members);

  const difficulty = roundDifficulty(round);
  const memberMap = new Map(members.map((m) => [m.user_id, m.name]));
  const lateIds = new Set(members.filter((m) => !playsRound(m.user_id, m.joined_at, round)).map((m) => m.user_id));
  const roundScores = scores
    .filter((s) => s.round_id === round.id && plausible(round.game, s.score_ms, difficulty) && !lateIds.has(s.user_id))
    .sort((a, b) => a.score_ms - b.score_ms || a.created_at.localeCompare(b.created_at));

  const done: LeaderboardEntry[] = [];
  for (let i = 0; i < roundScores.length; i++) {
    const s = roundScores[i];
    const rank = i > 0 && roundScores[i - 1].score_ms === s.score_ms ? done[i - 1].rank : i + 1;
    done.push({ uid: s.user_id, name: memberMap.get(s.user_id) ?? "Jugador", ms: s.score_ms, rank, createdAt: s.created_at });
  }

  const doneIds = new Set(done.map((d) => d.uid));
  const pending = members
    .filter((m) => !doneIds.has(m.user_id) && playsRound(m.user_id, m.joined_at, round))
    .map((m) => ({ uid: m.user_id, name: m.name }));

  const allDone = pending.length === 0 && done.length > 0;
  const ranked = GAMES[round.game].ranked;
  const winners = done.filter((d) => d.rank === 1);
  const lastMs = done.length ? done[done.length - 1].ms : null;
  const rawLast = allDone && ranked && done.length >= 2 && lastMs != null ? done.filter((d) => d.ms === lastMs) : [];
  const tiedLast = rawLast.length < done.length ? rawLast : [];

  const avgMs = done.length ? Math.round(done.reduce((a, d) => a + d.ms, 0) / done.length) : 0;
  const syncPct = Math.max(0, Math.round(100 - avgMs / 3));

  return { done, pending, allDone, winners, tiedLast, avgMs, syncPct };
}

export function latestCompletedRound(rounds: GameRound[], scores: GameScore[], members: Member[]) {
  const ordered = [...rounds].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id));
  for (const round of ordered) {
    const board = computeLeaderboard(round, scores, members);
    if (board.allDone) return { round, board };
  }
  return null;
}

export type TableStanding = {
  uid: string;
  name: string;
  roundsPlayed: number;
  wins: number;
  losses: number;
  bestByGame: Partial<Record<GameKind, number>>;
  avgScoreMs: number | null;
};

/** Tabla general acumulada de todas las rondas jugadas en una salida. */
export function computeTableLeaderboard(
  rounds: GameRound[],
  scores: GameScore[],
  members: Member[],
): TableStanding[] {
  const stats = new Map<string, {
    uid: string; name: string; roundsPlayed: number; timedRounds: number;
    wins: number; losses: number; bestByGame: Partial<Record<GameKind, number>>; sumMs: number;
  }>();

  for (const m of members) {
    stats.set(m.user_id, { uid: m.user_id, name: m.name, roundsPlayed: 0, timedRounds: 0, wins: 0, losses: 0, bestByGame: {}, sumMs: 0 });
  }

  for (const round of rounds) {
    const board = computeLeaderboard(round, scores, members);
    const chance = isChanceGame(round.game);
    const ranked = GAMES[round.game].ranked;
    const winnerIds = new Set(
      chance
        ? round.game === "ruleta" || coinWon(round) === true
          ? (round.target_user_id ? [round.target_user_id] : [])
          : []
        : ranked && board.done.length >= 2 && board.winners.length < board.done.length
          ? board.winners.map((w) => w.uid)
          : [],
    );
    const loserIds = new Set(
      chance
        ? round.game === "moneda" && coinWon(round) === false && round.target_user_id
          ? [round.target_user_id]
          : []
        : board.tiedLast.map((l) => l.uid),
    );

    for (const entry of board.done) {
      let row = stats.get(entry.uid);
      if (!row) {
        row = { uid: entry.uid, name: entry.name, roundsPlayed: 0, timedRounds: 0, wins: 0, losses: 0, bestByGame: {}, sumMs: 0 };
        stats.set(entry.uid, row);
      }
      row.roundsPlayed += 1;
      if (!chance) {
        row.timedRounds += 1;
        row.sumMs += entry.ms;
        const prev = row.bestByGame[round.game];
        if (prev == null || entry.ms < prev) row.bestByGame[round.game] = entry.ms;
      }
      if (winnerIds.has(entry.uid)) row.wins += 1;
      if (loserIds.has(entry.uid)) row.losses += 1;
    }
  }

  return Array.from(stats.values())
    .map((r) => ({
      uid: r.uid,
      name: r.name,
      roundsPlayed: r.roundsPlayed,
      wins: r.wins,
      losses: r.losses,
      bestByGame: r.bestByGame,
      avgScoreMs: r.timedRounds > 0 ? Math.round(r.sumMs / r.timedRounds) : null,
    }))
    .sort((a, b) =>
      b.wins - a.wins
      || b.roundsPlayed - a.roundsPlayed
      || (a.avgScoreMs ?? Number.POSITIVE_INFINITY) - (b.avgScoreMs ?? Number.POSITIVE_INFINITY)
      || a.name.localeCompare(b.name),
    );
}
