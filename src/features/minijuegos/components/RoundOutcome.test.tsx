import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Member } from "@/features/cuenta";
import { computeLeaderboard, type GameRound } from "../domain/games";
import { computeRoundSurcharge } from "../domain/payout";
import { ChanceParticipants } from "./RoundOutcome";

const members: Member[] = [
  { bill_id: "b", user_id: "u1", name: "Nore", is_host: true },
  { bill_id: "b", user_id: "u2", name: "Benja", is_host: false },
];

const round: GameRound = {
  id: "r1",
  bill_id: "b",
  game: "ruleta",
  castigo_kind: "none",
  castigo_pct: 0,
  target_user_id: "u1",
  player_ids: ["u1", "u2"],
  created_by: "u1",
  created_at: "2026-12-30T20:00:00Z",
};

it("no muestra montos en cero cuando la ronda de azar todavía no tiene consumos", () => {
  const board = computeLeaderboard(round, [], members);
  const payout = computeRoundSurcharge(board, round, { u1: 0, u2: 0 }, { u1: 0, u2: 0 });
  const html = renderToStaticMarkup(
    <ChanceParticipants round={round} board={board} payout={payout} uid="u1" currency="CLP" />,
  );
  expect(html).toContain("No paga");
  expect(html).not.toContain("$0");
});
