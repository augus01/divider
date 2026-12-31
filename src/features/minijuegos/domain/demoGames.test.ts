import { describe, expect, it } from "vitest";
import { GAMES, plausible, type GameRound } from "./games";
import {
  DEMO_GAME_MEMBERS,
  DEMO_SCORE_RANGES,
  generateDemoScore,
  needsDemoCoinFlip,
  nextDemoLobbyMember,
  pendingDemoLobbyMembers,
  pendingDemoScorers,
  pickDemoCoinChoice,
  type TimedGame,
} from "./demoGames";

describe("demoGames", () => {
  it("genera puntajes humanos creíbles y plausibles para todos los juegos cronometrados y de tablero", () => {
    const games = Object.keys(DEMO_SCORE_RANGES) as TimedGame[];
    expect(games).toHaveLength(8);
    for (const game of games) {
      const [min, max] = DEMO_SCORE_RANGES[game];
      expect(min).toBeGreaterThanOrEqual(GAMES[game].min);
      expect(max).toBeLessThanOrEqual(GAMES[game].max);
      for (const sample of [0, 0.25, 0.5, 0.75, 0.999]) {
        const score = generateDemoScore(game, () => sample);
        expect(score).toBeGreaterThanOrEqual(min);
        expect(score).toBeLessThanOrEqual(max);
        expect(plausible(game, score)).toBe(true);
      }
    }
  });

  it("elige cara o sello según el valor aleatorio", () => {
    expect(pickDemoCoinChoice(() => 0.1)).toBe("cara");
    expect(pickDemoCoinChoice(() => 0.8)).toBe("sello");
  });

  it("ordena la entrada al lobby hasta que Cata, Benja y Sofi estén listos", () => {
    expect(pendingDemoLobbyMembers([], "r1")).toEqual(["cata", "benja", "sofi"]);
    expect(pendingDemoLobbyMembers([{ uid: "demo:cata", readyFor: "r1" }], "r1")).toEqual(["benja", "sofi"]);
    expect(nextDemoLobbyMember([], "r1")).toBe("cata");
    expect(nextDemoLobbyMember([{ uid: "demo:cata", readyFor: "r1" }], "r1")).toBe("benja");
    expect(
      nextDemoLobbyMember(
        [
          { uid: "demo:cata", readyFor: "r1" },
          { uid: "demo:benja", readyFor: "r1" },
          { uid: "demo:sofi", readyFor: "r1" },
        ],
        "r1",
      ),
    ).toBeNull();
    expect(
      pendingDemoLobbyMembers(
        [
          { uid: "demo:cata", readyFor: "r1" },
          { uid: "demo:benja", readyFor: "r1" },
          { uid: "demo:sofi", readyFor: "r1" },
        ],
        "r1",
      ),
    ).toEqual([]);
  });

  it("detecta puntajes pendientes y lanzamientos de moneda para simulados", () => {
    const members = [
      { bill_id: "b1", user_id: "host", name: "Ana", is_host: true, is_simulated: false },
      ...DEMO_GAME_MEMBERS.map((m) => ({ bill_id: "b1", user_id: m.userId, name: m.name, is_host: false, is_simulated: true })),
    ];
    const timedRound: GameRound = {
      id: "r1",
      bill_id: "b1",
      game: "reflejos",
      castigo_kind: "recargo",
      castigo_pct: 10,
      created_by: "host",
      created_at: "2026-12-30T12:00:00Z",
      player_ids: ["host", "demo:cata", "demo:benja", "demo:sofi"],
    };
    expect(pendingDemoScorers(timedRound, [], members)).toEqual(["cata", "benja", "sofi"]);
    expect(
      pendingDemoScorers(
        timedRound,
        [{ round_id: "r1", bill_id: "b1", user_id: "demo:cata", score_ms: 310, created_at: "2026-12-30T12:00:02Z" }],
        members,
      ),
    ).toEqual(["benja", "sofi"]);

    const coinRound: GameRound = {
      ...timedRound,
      id: "r2",
      game: "moneda",
      target_user_id: "demo:benja",
      coin_choice: null,
      coin_result: null,
    };
    expect(needsDemoCoinFlip(coinRound, members)).toBe(true);
    expect(needsDemoCoinFlip({ ...coinRound, target_user_id: "host" }, members)).toBe(false);
    expect(needsDemoCoinFlip({ ...coinRound, coin_result: "cara" }, members)).toBe(false);
  });
});
