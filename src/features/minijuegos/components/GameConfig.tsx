import { CoverFlow, type CoverItem } from "@/components/CoverFlow";
import { GAME_KINDS, GAMES, type GameKind } from "../domain/games";
import { COVERS, GameCover } from "./GameCover";

const COVER_ITEMS: CoverItem<GameKind>[] = GAME_KINDS.map((g) => ({
  id: g, title: GAMES[g].t, text: GAMES[g].d, tint: COVERS[g].bg, cover: <GameCover game={g} />,
}));

/** Elección del juego. Solo la usa el anfitrión. */
export function GameConfig({ game, onChange }: { game: GameKind; onChange: (game: GameKind) => void }) {
  return <CoverFlow legend="Juego" name="juego" hint="Desliza para ver más juegos" items={COVER_ITEMS} value={game} onChange={onChange} />;
}
