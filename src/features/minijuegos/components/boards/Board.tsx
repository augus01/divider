import type { ComponentType } from "react";
import type { BoardGame } from "@/features/minijuegos/domain/games";
import type { BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { Colores } from "./Colores";
import { Distinto } from "./Distinto";
import { Memoria } from "./Memoria";
import { Orden } from "./Orden";
import { Punteria } from "./Punteria";

const BOARD: Record<BoardGame, ComponentType<BoardProps>> = {
  punteria: Punteria, orden: Orden, colores: Colores, memoria: Memoria, distinto: Distinto,
};

export function Board({ game, seed, difficulty, onFinish }: BoardProps & { game: BoardGame }) {
  const Game = BOARD[game];
  return <Game seed={seed} difficulty={difficulty} onFinish={onFinish} />;
}
