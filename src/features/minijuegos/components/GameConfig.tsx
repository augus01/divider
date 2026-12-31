import { useState } from "react";
import { CoverFlow, type CoverItem } from "@/components/CoverFlow";
import {
  DIFFICULTY_LABEL,
  GAME_KINDS,
  GAMES,
  gameDescription,
  isChanceGame,
  type GameDifficulty,
  type GameKind,
} from "../domain/games";
import { COVERS, DIFFICULTY_COVERS, DifficultyCover, GameCover } from "./GameCover";

export type ConfigStep = "game" | "difficulty";

const toCover = (g: GameKind, badge?: string): CoverItem<GameKind> => ({
  id: g, title: GAMES[g].t, text: GAMES[g].d, tint: COVERS[g].bg, cover: <GameCover game={g} />, badge,
});

const CLASSIC_ITEMS: CoverItem<GameKind>[] = GAME_KINDS.filter((g) => !isChanceGame(g)).map((g) => toCover(g));
const BRAVE_ITEMS: CoverItem<GameKind>[] = GAME_KINDS.filter(isChanceGame).map((g) => toCover(g, "Para los más valientes"));

type Props = {
  game: GameKind;
  difficulty: GameDifficulty;
  initialStep?: ConfigStep;
  onChangeGame: (game: GameKind) => void;
  onChangeDifficulty: (difficulty: GameDifficulty) => void;
  onStepChange?: (step: ConfigStep) => void;
  onDone: () => void;
};

/**
 * Elección de juego y dificultad dentro de la misma tarjeta, con transición entre
 * el carrusel de juegos y el carrusel de dificultad (Normal / Difícil). Solo la usa el anfitrión.
 */
export function GameConfig({
  game,
  difficulty,
  initialStep = "game",
  onChangeGame,
  onChangeDifficulty,
  onStepChange,
  onDone,
}: Props) {
  const brave = isChanceGame(game);
  const [step, setStep] = useState<ConfigStep>(() => (brave ? "game" : initialStep));
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);

  const items = brave ? BRAVE_ITEMS : CLASSIC_ITEMS;
  const difficultyItems: CoverItem<GameDifficulty>[] = [
    {
      id: "normal",
      title: DIFFICULTY_LABEL.normal,
      text: gameDescription(game, "normal"),
      tint: DIFFICULTY_COVERS.normal.bg,
      cover: <DifficultyCover difficulty="normal" />,
      badge: GAMES[game].t,
    },
    {
      id: "dificil",
      title: DIFFICULTY_LABEL.dificil,
      text: gameDescription(game, "dificil"),
      tint: DIFFICULTY_COVERS.dificil.bg,
      cover: <DifficultyCover difficulty="dificil" />,
      badge: GAMES[game].t,
    },
  ];

  function goStep(next: ConfigStep) {
    setDirection(next === "difficulty" ? "next" : "prev");
    setStep(next);
    onStepChange?.(next);
  }

  if (step === "difficulty" && !brave) {
    return (
      <div className="config-viewport">
        <div className={`stack config-pane${direction === "next" ? " config-enter-next" : ""}`} style={{ gap: 12 }}>
          <div className="config-subhead">
            <button type="button" className="config-back" onClick={() => goStep("game")}>
              ← Cambiar juego
            </button>
            <span className="pill pill-gray">{GAMES[game].t}</span>
          </div>
          <CoverFlow
            key={`dificultad-${game}`}
            legend="Dificultad"
            name="dificultad"
            hint="Desliza para elegir el nivel"
            items={difficultyItems}
            value={difficulty}
            onChange={onChangeDifficulty}
          />
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={onDone}>
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="config-viewport">
      <div className={`stack config-pane${direction === "prev" ? " config-enter-prev" : ""}`} style={{ gap: 12 }}>
        <div className="tabs game-sections" role="tablist" aria-label="Sección de juegos">
          <button
            type="button"
            role="tab"
            aria-selected={!brave}
            className={`tab${!brave ? " on" : ""}`}
            onClick={() => { if (brave) onChangeGame(CLASSIC_ITEMS[0].id); }}
          >
            Clásicos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={brave}
            className={`tab${brave ? " on" : ""}`}
            onClick={() => { if (!brave) onChangeGame(BRAVE_ITEMS[0].id); }}
          >
            Para los más valientes
          </button>
        </div>
        <CoverFlow
          key={brave ? "valientes" : "clasicos"}
          legend={brave ? "Para los más valientes" : "Juego"}
          name="juego"
          hint={brave ? "Desliza para elegir el juego de azar" : "Desliza para ver más juegos"}
          items={items}
          value={game}
          onChange={onChangeGame}
        />
        {brave ? (
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={onDone}>
            Listo
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={() => goStep("difficulty")}>
            Elegir dificultad
          </button>
        )}
      </div>
    </div>
  );
}
