import { MAX_AMOUNT, parseAmount } from "@/shared/receipt";
import type { Item } from "@/features/cuenta";

type ReviewRow = { kind: "item" | "discount"; name: string; amount: string };

export function isMissingReviewAmount(row: Pick<ReviewRow, "name" | "amount">) {
  return row.name.trim() !== "" && !parseAmount(row.amount);
}

export const exceedsMaxAmount = (text: string) => Math.abs(parseAmount(text) ?? 0) > MAX_AMOUNT;

export function canSaveReview(rows: ReviewRow[], diff: number | null) {
  return diff === 0 && !rows.some((r) => isMissingReviewAmount(r) || exceedsMaxAmount(r.amount))
    && rows.some((r) => r.kind === "item" && parseAmount(r.amount));
}

/** "EL MUELLE" → "El Muelle"; lo demás queda igual. */
export const niceName = (m: string | null) =>
  !m ? "" : m === m.toUpperCase() ? m.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : m;

/** Lo que se leyó de una foto nueva y todavía no se guarda. */
export type Reading = {
  /** Foto y espacio donde se subió, para dejarla en la boleta si la lectura se acepta. */
  photo?: { photoId: string; receiptId?: string };
  merchant: string | null; total: number | null; tip_pct: number;
  items: { kind: "item" | "discount"; name: string; qty: number; line_total: number }[];
};
export type ReadingRow = { key: string; id?: string; kind: "item" | "discount"; name: string; qty: number; amount: string; fresh?: boolean };

const same = (a: { kind: string; name: string; line_total: number }, b: typeof a) =>
  a.kind === b.kind && a.line_total === b.line_total && a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/**
 * Cruza la lectura nueva con los ítems guardados: el que no cambia conserva su id (y quién lo eligió),
 * el resto entra como nuevo, y `gone` son los guardados que la foto nueva ya no trae.
 */
export function mergeReading(current: Pick<Item, "id" | "kind" | "name" | "line_total">[], reading: Reading) {
  const left = [...current];
  const rows = reading.items.map((item, i): ReadingRow => {
    const at = left.findIndex((c) => same(c, item));
    const kept = at < 0 ? undefined : left.splice(at, 1)[0];
    return {
      key: kept?.id ?? `nuevo-${i}`, id: kept?.id, kind: item.kind, name: item.name, qty: item.qty,
      amount: String(Math.abs(item.line_total)), fresh: !kept,
    };
  });
  return { rows, gone: left.map((c) => c.name) };
}

const readings = new Map<string, Reading>();
/** Deja una lectura pendiente para la pantalla de revisión, que la retira al mostrarla. */
export const keepReading = (receiptId: string, reading: Reading) => { readings.set(receiptId, reading); };
export const takeReading = (receiptId: string) => {
  const reading = readings.get(receiptId);
  readings.delete(receiptId);
  return reading;
};
