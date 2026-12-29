import { expect, it } from "vitest";
import { BILL_DAYS, PAYOUT_DAYS, PAYOUT_FORM_NOTICE, RECEIPT_PHOTO_DAYS } from "./retention.ts";

it("mantiene los plazos de retención de la app y de SQL alineados", () => {
  const [migration] = Object.values(import.meta.glob<string>("../../migrations/20261229100000_privacy_and_retention.sql", {
    query: "?raw", import: "default", eager: true,
  }));
  const [, retention] = migration.match(/create function private\.retention\(kind text\)[\s\S]*?\$\$([\s\S]*?)\$\$;/) ?? [];
  const days = Object.fromEntries(Array.from(
    (retention ?? "").matchAll(/when '([a-z_]+)' then return interval '(\d+) days';/g),
    ([, kind, count]) => [kind, Number(count)],
  ));
  expect(days).toEqual({ payout: PAYOUT_DAYS, receipt_photo: RECEIPT_PHOTO_DAYS, bill: BILL_DAYS });
});

it("incluye el plazo de transferencia en el aviso para el formulario", () => {
  expect(PAYOUT_FORM_NOTICE).toBe(`Solo las personas de esta salida verán estos datos. Se borran cuando todos te paguen, o ${PAYOUT_DAYS} días después de cerrar la salida.`);
});
