import { MAX_AMOUNT, parseAmount } from "@functions/parse-receipt/normalize.ts";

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
