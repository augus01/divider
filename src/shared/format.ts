import { currencyCode } from "./receipt.ts";

export function money(n: number | null | undefined, currency = "CLP") {
  if (n == null) return "—";
  const code = currencyCode(currency);
  return new Intl.NumberFormat("es-CL", {
    maximumFractionDigits: 0,
    ...(code ? { style: "currency", currency: code } : {}),
  }).format(n);
}
