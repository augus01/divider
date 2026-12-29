import { MAX_AMOUNT, parseAmount } from "@/shared/receipt";
import type { TableData } from "@/features/cuenta";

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

/** Ítems ya marcados de la boleta que una foto nueva reemplazaría; sin `receiptId`, la primera. */
export function claimedItemIds({ receipts, items, claims }: Pick<TableData, "receipts" | "items" | "claims">, receiptId?: string) {
  const target = receiptId ?? receipts[0]?.id;
  const claimed = new Set(claims.map((c) => c.item_id));
  return items.filter((i) => i.receipt_id === target && claimed.has(i.id)).map((i) => i.id);
}
