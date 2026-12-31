import { api } from "@/infrastructure/http";
import type { SummaryResponse } from "@/shared/summary";

export function requestBillSummary(billId: string, signal?: AbortSignal) {
  return api<SummaryResponse>(`bills/${billId}/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    signal,
  });
}
