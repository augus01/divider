import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Member } from "@/features/cuenta";
import type { SalidaModel } from "../hooks/useSalida";
import { PersonRow } from "./EveryoneOwes";

const members: Member[] = [
  { bill_id: "b", user_id: "ana", name: "Nore", is_host: true },
  { bill_id: "b", user_id: "beto", name: "Benja", is_host: false },
  { bill_id: "b", user_id: "caro", name: "Caro", is_host: false },
];

const salida = {
  split: {
    owed: { ana: 0, beto: 10_000, caro: 0 },
    tips: { ana: 0, beto: 0, caro: 0 },
    lines: { ana: [], beto: [{ name: "Pizza", fraction: 1 }], caro: [] },
  },
  uid: "beto",
  cur: "CLP",
  closed: false,
  finalOf: (u: string) => (u === "beto" ? 10_000 : 0),
  breakdownOf: () => null,
  chanceWinOf: (u: string) => (u === "ana" ? "ruleta" : null),
} as unknown as SalidaModel;

it("muestra como ganador de la ruleta a quien no tiene consumos en vez de Eligiendo", () => {
  const winner = renderToStaticMarkup(createElement(PersonRow, { salida, member: members[0], featured: true }));
  expect(winner).toContain("Ganó la ruleta");
  expect(winner).toContain("$0");
  expect(winner).not.toContain("Eligiendo");

  const choosing = renderToStaticMarkup(createElement(PersonRow, { salida, member: members[2], featured: true }));
  expect(choosing).toContain("Eligiendo");

  const payer = renderToStaticMarkup(createElement(PersonRow, { salida, member: members[1], featured: true }));
  expect(payer).toContain("$10.000");
});
