import { useState } from "react";
import { CoverFlow, type CoverItem } from "@/components/CoverFlow";
import { useLocale } from "@/shared/useLocale";
import { DIFFICULTY_TEXT, gameDesc, gameTitle } from "../domain/gameCopy";
import { GAME_KINDS, isChanceGame, type GameDifficulty, type GameKind } from "../domain/games";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { COVERS, DIFFICULTY_COVERS, DifficultyCover, GameCover } from "./GameCover";

export type ConfigStep = "game" | "difficulty";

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
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const brave = isChanceGame(game);
  const [step, setStep] = useState<ConfigStep>(() => (brave ? "game" : initialStep));
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);

  const toCover = (g: GameKind, badge?: string): CoverItem<GameKind> => ({
    id: g, title: gameTitle(g, locale), text: gameDesc(g, "normal", locale), tint: COVERS[g].bg, cover: <GameCover game={g} />, badge,
  });
  const classicItems = GAME_KINDS.filter((g) => !isChanceGame(g)).map((g) => toCover(g));
  const braveItems = GAME_KINDS.filter(isChanceGame).map((g) => toCover(g, t.braveSection));
  const items = brave ? braveItems : classicItems;
  const currentTitle = gameTitle(game, locale);

  const difficultyItems: CoverItem<GameDifficulty>[] = [
    {
      id: "normal",
      title: DIFFICULTY_TEXT[locale].normal,
      text: gameDesc(game, "normal", locale),
      tint: DIFFICULTY_COVERS.normal.bg,
      cover: <DifficultyCover difficulty="normal" />,
      badge: currentTitle,
    },
    {
      id: "dificil",
      title: DIFFICULTY_TEXT[locale].dificil,
      text: gameDesc(game, "dificil", locale),
      tint: DIFFICULTY_COVERS.dificil.bg,
      cover: <DifficultyCover difficulty="dificil" />,
      badge: currentTitle,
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
              {t.backChangeGame}
            </button>
            <span className="pill pill-gray">{currentTitle}</span>
          </div>
          <CoverFlow
            key={`dificultad-${game}`}
            legend={t.difficultyLegend}
            name="dificultad"
            hint={t.difficultyHint}
            items={difficultyItems}
            value={difficulty}
            onChange={onChangeDifficulty}
          />
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={onDone}>
            {t.doneBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="config-viewport">
      <div className={`stack config-pane${direction === "prev" ? " config-enter-prev" : ""}`} style={{ gap: 12 }}>
        <div className="tabs game-sections" role="tablist" aria-label={t.gameSectionsAria}>
          <button
            type="button"
            role="tab"
            aria-selected={!brave}
            className={`tab${!brave ? " on" : ""}`}
            onClick={() => { if (brave) onChangeGame(classicItems[0].id); }}
          >
            {t.classicsTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={brave}
            className={`tab${brave ? " on" : ""}`}
            onClick={() => { if (!brave) onChangeGame(braveItems[0].id); }}
          >
            {t.braveSection}
          </button>
        </div>
        <CoverFlow
          key={brave ? "valientes" : "clasicos"}
          legend={brave ? t.braveSection : t.gameLegend}
          name="juego"
          hint={brave ? t.braveHint : t.classicsHint}
          items={items}
          value={game}
          onChange={onChangeGame}
        />
        {brave ? (
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={onDone}>
            {t.doneBtn}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" data-sheet-focus onClick={() => goStep("difficulty")}>
            {t.chooseDifficultyBtn}
          </button>
        )}
      </div>
    </div>
  );
}
