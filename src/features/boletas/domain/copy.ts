import type { Locale } from "@/shared/locale";
import type { ReviewIssue } from "@/shared/receipt";
import { BOLETAS_EN } from "./copyEn";
import { BOLETAS_ES, type BoletasCopy } from "./copyEs";

export type { BoletasCopy };

export const BOLETAS_COPY: Record<Locale, BoletasCopy> = {
  es: BOLETAS_ES,
  en: BOLETAS_EN,
};

const REVIEW_REASONS_EN: Record<string, string> = {
  "Monto no legible": "Amount not readable",
  "Cantidad por revisar": "Check quantity",
  "Cantidad × precio unitario no coincide con el monto": "Quantity × unit price does not match amount",
};

export function translateReviewReason(reason: string, locale: Locale): string {
  if (locale === "es") return reason;
  return REVIEW_REASONS_EN[reason] ?? reason;
}

export function translateIssueMessage(issue: ReviewIssue, locale: Locale): string {
  if (locale === "es") return issue.message;
  if (issue.code === "unreadable_item") {
    const item = /«(.+)»/.exec(issue.message)?.[1];
    return item ? `Amount out of range in "${item}".` : "Item amount out of range.";
  }
  if (issue.code === "missing_total") return "Could not read the receipt total.";
  if (issue.code === "subtotal_mismatch") return "Printed subtotal does not match the extracted items.";
  if (issue.code === "tip_mismatch") return "Tip amount does not match the receipt.";
  if (issue.message.includes("propina no coincide")) {
    return "Total with tip does not exactly match total + tip.";
  }
  if (issue.message.includes("consumo más propina")) {
    return "Printed total does not match subtotal plus tip.";
  }
  return "Sum of items does not match the printed total.";
}
