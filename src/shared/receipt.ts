// Normalización y validación de la transcripción. Sin dependencias: se comparte con el cliente.

export type RawReceipt = {
  /** `false` cuando el lector dice que la foto no es una boleta. */
  is_receipt?: boolean;
  merchant?: string;
  currency?: string;
  items: { name: string; qty?: string; unit_price?: string; line_total: string }[];
  discounts?: { name: string; amount: string }[];
  subtotal?: string;
  tip_suggested?: string;
  total: string;
};

export type NormItem = { name: string; qty: number; unit_price: number | null; line_total: number };

const currencyCodes = new Set(Intl.supportedValuesOf?.("currency") ?? ["CLP"]);

export function currencyCode(input: unknown): string | undefined {
  if (typeof input !== "string") return;
  const trimmed = input.trim();
  if (!/^[A-Za-z]{3}$/.test(trimmed)) return;
  const code = trimmed.toUpperCase();
  return currencyCodes.has(code) ? code : undefined;
}

/** "$ 12.990" → 12990 · "12,990" → 12990 · "1.234,50" → 1235 · "-3.000" / "(3.000)" → -3000 */
export const MAX_AMOUNT = 100_000_000;

/** Un monto leído de la foto que pasa del máximo es una mala lectura: cuenta como no leído. */
function readAmount(input: string | number | null | undefined): number | null {
  const amount = parseAmount(input);
  return amount != null && Math.abs(amount) > MAX_AMOUNT ? null : amount;
}

export function parseAmount(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === "number") return Math.round(input);
  const s = input.trim();
  if (!s) return null;
  const negative = /^-|-$|^\(.*\)$/.test(s.replace(/\s|\$/g, ""));
  let body = s.replace(/[^\d.,]/g, "");
  if (!body) return null;
  // Decimales: un separador final seguido de 1–2 dígitos (no 3, que es miles).
  let decimals = "";
  const m = body.match(/^(.*)[.,](\d{1,2})$/);
  if (m && m[1].length) { body = m[1]; decimals = m[2]; }
  const intPart = Number(body.replace(/[.,]/g, ""));
  if (!Number.isFinite(intPart)) return null;
  const value = Math.round(intPart + (decimals ? Number(`0.${decimals}`) : 0));
  return negative ? -value : value;
}

export function parseQty(input?: string): number {
  const n = parseInt((input ?? "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) && n > 0 && n <= 9999 ? n : 1;
}

/** Monto de la propina impresa: "$ 1.000", "10%" (sobre `base`) o "10% $1.000". */
function tipAmount(input: string | undefined, base: number): number {
  const percent = /(\d+(?:[.,]\d+)?)\s*%/;
  const amount = parseAmount(input?.replace(percent, ""));
  if (amount != null) return Math.max(0, amount);
  return Math.round((base * Number(input?.match(percent)?.[1].replace(",", ".") ?? 0)) / 100);
}

export function normalize(raw: RawReceipt) {
  const read: NormItem[] = (raw.items ?? [])
    .map((it) => {
      const qty = parseQty(it.qty);
      const unit = readAmount(it.unit_price);
      const line = readAmount(it.line_total) ?? readAmount(unit != null ? unit * qty : null);
      return { name: (it.name ?? "").trim() || "Ítem", qty, unit_price: unit, line_total: line ?? 0 };
    })
    .filter((it) => it.line_total !== 0);
  // Una línea de propina no es consumo ni descuento, aunque la foto se lea así: se cobra una sola vez, como porcentaje.
  const isTip = (it: { name: string }) => /\bpropina\b/i.test(it.name);
  const items = read.filter((it) => !isTip(it));

  const readDiscounts = (raw.discounts ?? [])
    .map((d) => ({ name: (d.name ?? "").trim() || "Descuento", amount: -Math.abs(readAmount(d.amount) ?? 0) }))
    .filter((d) => d.amount !== 0);
  const discounts = readDiscounts.filter((d) => !isTip(d));

  const itemsSum = items.reduce((a, b) => a + b.line_total, 0);
  const discount_total = discounts.reduce((a, b) => a + b.amount, 0); // negativo

  const base = itemsSum + discount_total;
  const printed = readAmount(raw.total);
  const tipLines = [...read.filter(isTip).map((it) => it.line_total), ...readDiscounts.filter(isTip).map((d) => -d.amount)];
  // Un «10» suelto en la línea de propina es el porcentaje, no pesos.
  const lineTip = tipLines.reduce((a, b) => a + (b <= 100 && b * 100 < base ? Math.round((base * b) / 100) : b), 0);
  const tip = tipAmount(raw.tip_suggested, base) || lineTip;
  const total = tip > 0 && printed === base + tip ? base : printed;
  const tip_pct = tip <= 0 ? 0 : base > 0 ? Math.min(100, Math.max(1, Math.round((tip * 100) / base))) : 10;
  const computed = base;

  return {
    merchant: raw.merchant?.trim() || null,
    currency: currencyCode(raw.currency) ?? "CLP",
    items,
    discounts,
    subtotal: readAmount(raw.subtotal),
    discount_total,
    computed,
    total,
    tip_pct,
    ok: total != null && computed === total && items.length > 0,
  };
}
