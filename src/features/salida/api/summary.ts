import { api } from "@/infrastructure/http";
import type { Locale } from "@/shared/locale";
import type { SummaryResponse } from "@/shared/summary";

export function requestBillSummary(billId: string, locale: Locale = "es", signal?: AbortSignal) {
  return api<SummaryResponse>(`bills/${billId}/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
    signal,
  });
}
