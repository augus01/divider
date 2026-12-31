import type { GameDifficulty, GameKind } from "./games";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
};

/** Clave única de práctica por salida, ronda pendiente, juego y nivel. */
export const practiceKey = (billId: string, readyKey: string, game: GameKind, difficulty: GameDifficulty) =>
  `divider:practica:${billId}:${readyKey}:${game}:${difficulty}`;

export function hasPracticed(
  billId: string,
  readyKey: string,
  game: GameKind,
  difficulty: GameDifficulty,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(practiceKey(billId, readyKey, game, difficulty)) === "1";
  } catch {
    return false;
  }
}

export function markPracticed(
  billId: string,
  readyKey: string,
  game: GameKind,
  difficulty: GameDifficulty,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(practiceKey(billId, readyKey, game, difficulty), "1");
  } catch {
    // Sin storage disponible en el navegador.
  }
}
