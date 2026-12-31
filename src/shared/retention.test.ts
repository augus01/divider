import { expect, it } from "vitest";
import { BILL_DAYS, DEMO_BILL_HOURS, GROUP_INACTIVE_DAYS, PAYOUT_DAYS, PAYOUT_FORM_NOTICE, RECEIPT_PHOTO_DAYS } from "./retention.ts";

it("mantiene los plazos de retención de la app y de SQL alineados", () => {
  const migrations = Object.entries(import.meta.glob<string>("../../migrations/*.sql", {
    query: "?raw", import: "default", eager: true,
  })).sort(([a], [b]) => a.localeCompare(b));
  let retention = "";
  for (const [, sql] of migrations) {
    const match = sql.match(/create (?:or replace )?function private\.retention\(kind text\)[\s\S]*?\$\$([\s\S]*?)\$\$/);
    if (match) retention = match[1];
  }
  const days = Object.fromEntries(Array.from(
    retention.matchAll(/when '([a-z_]+)' then return interval '(\d+) days';/g),
    ([, kind, count]) => [kind, Number(count)],
  ));
  const hours = Object.fromEntries(Array.from(
    retention.matchAll(/when '([a-z_]+)' then return interval '(\d+) hours';/g),
    ([, kind, count]) => [kind, Number(count)],
  ));
  expect(days).toEqual({
    payout: PAYOUT_DAYS,
    receipt_photo: RECEIPT_PHOTO_DAYS,
    bill: BILL_DAYS,
    group: GROUP_INACTIVE_DAYS,
  });
  expect(hours).toEqual({ demo_bill: DEMO_BILL_HOURS });
});

it("incluye el plazo de transferencia en el aviso para el formulario", () => {
  expect(PAYOUT_FORM_NOTICE).toBe(`Solo las personas de esta salida verán estos datos. Se borran cuando todos te paguen, o ${PAYOUT_DAYS} días después de cerrar la salida.`);
});
