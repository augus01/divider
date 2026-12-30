import { CoverFlow, type CoverItem } from "@/components/CoverFlow";
import { GAME_KINDS, GAMES, isChanceGame, type GameKind } from "../domain/games";
import { COVERS, GameCover } from "./GameCover";

const toCover = (g: GameKind, badge?: string): CoverItem<GameKind> => ({
  id: g, title: GAMES[g].t, text: GAMES[g].d, tint: COVERS[g].bg, cover: <GameCover game={g} />, badge,
});

const CLASSIC_ITEMS: CoverItem<GameKind>[] = GAME_KINDS.filter((g) => !isChanceGame(g)).map((g) => toCover(g));
const BRAVE_ITEMS: CoverItem<GameKind>[] = GAME_KINDS.filter(isChanceGame).map((g) => toCover(g, "Para los más valientes"));

/** Elección del juego, separado entre clásicos y la sección «Para los más valientes». Solo la usa el anfitrión. */
export function GameConfig({ game, onChange }: { game: GameKind; onChange: (game: GameKind) => void }) {
  const brave = isChanceGame(game);
  const items = brave ? BRAVE_ITEMS : CLASSIC_ITEMS;

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="tabs game-sections" role="tablist" aria-label="Sección de juegos">
        <button
          type="button"
          role="tab"
          aria-selected={!brave}
          className={`tab${!brave ? " on" : ""}`}
          onClick={() => { if (brave) onChange(CLASSIC_ITEMS[0].id); }}
        >
          Clásicos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={brave}
          className={`tab${brave ? " on" : ""}`}
          onClick={() => { if (!brave) onChange(BRAVE_ITEMS[0].id); }}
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
        onChange={onChange}
      />
    </div>
  );
}
