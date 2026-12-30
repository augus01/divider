import { MAX_AMOUNT, normalize, parseAmount, type ReviewIssue } from "@/shared/receipt";
import type { Item, Receipt } from "@/features/cuenta";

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
  merchant: string | null;
  total: number | null;
  tip_pct: number;
  tip_amount?: number | null;
  printed_tip?: number;
  issues?: ReviewIssue[];
  items: {
    kind: "item" | "discount";
    name: string;
    qty: number;
    unit_price?: number | null;
    line_total: number;
    needs_review?: boolean;
    review_reason?: string | null;
  }[];
};

export type ReadingRow = {
  key: string;
  id?: string;
  kind: "item" | "discount";
  name: string;
  qty: number;
  unitPrice?: number | null;
  amount: string;
  fresh?: boolean;
  needsReview?: boolean;
  reviewReason?: string | null;
};

const same = (a: { kind: string; name: string; line_total: number }, b: typeof a) =>
  a.kind === b.kind && a.line_total === b.line_total && a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/** Convierte un ítem guardado a fila editable de la tabla de revisión. */
export const toReviewRow = (it: Item, flag?: { needsReview: boolean; reviewReason: string | null }): ReadingRow => ({
  key: it.id,
  id: it.id,
  kind: it.kind,
  name: it.name,
  qty: it.qty,
  unitPrice: it.unit_price,
  amount: it.line_total ? String(Math.abs(it.line_total)) : "",
  needsReview: flag?.needsReview || (it.kind === "item" && it.line_total === 0),
  reviewReason: flag?.reviewReason ?? (it.kind === "item" && it.line_total === 0 ? "Monto no legible" : null),
});

/**
 * Recalcula en código las marcas «Por revisar» de una boleta recién escaneada
 * usando su transcripción literal (`raw_parse`).
 */
export function reviewFromReceipt(receipt: Pick<Receipt, "status" | "raw_parse"> | null, items: Item[]) {
  if (!receipt?.raw_parse || receipt.status !== "review") {
    return { rows: items.map((it) => toReviewRow(it)), issues: [] as ReviewIssue[], printedTip: 0 };
  }
  const n = normalize(receipt.raw_parse);
  const normItems = [...n.items];
  const rows = items.map((it) => {
    if (it.kind !== "item") return toReviewRow(it);
    const idx = normItems.findIndex(
      (ni) => ni.line_total === it.line_total && ni.qty === it.qty && ni.name.trim().toLowerCase() === it.name.trim().toLowerCase(),
    );
    const matched = idx >= 0 ? normItems.splice(idx, 1)[0] : undefined;
    return toReviewRow(it, matched ? { needsReview: matched.needs_review, reviewReason: matched.review_reason } : undefined);
  });
  return { rows, issues: n.issues, printedTip: n.tip_amount };
}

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
      key: kept?.id ?? `nuevo-${i}`,
      id: kept?.id,
      kind: item.kind,
      name: item.name,
      qty: item.qty,
      unitPrice: item.unit_price ?? null,
      amount: item.line_total ? String(Math.abs(item.line_total)) : "",
      fresh: !kept,
      needsReview: item.needs_review ?? (item.kind === "item" && item.line_total === 0),
      reviewReason: item.review_reason ?? (item.kind === "item" && item.line_total === 0 ? "Monto no legible" : null),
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
