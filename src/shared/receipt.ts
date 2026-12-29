// Normalización y validación de la transcripción. Sin dependencias: se comparte con el cliente.

export type RawReceipt = {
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
  const isTip = (it: NormItem) => /^propina\b/i.test(it.name);
  const items = read.filter((it) => !isTip(it));

  const discounts = (raw.discounts ?? [])
    .map((d) => ({ name: (d.name ?? "").trim() || "Descuento", amount: -Math.abs(readAmount(d.amount) ?? 0) }))
    .filter((d) => d.amount !== 0);

  const itemsSum = items.reduce((a, b) => a + b.line_total, 0);
  const discount_total = discounts.reduce((a, b) => a + b.amount, 0); // negativo
  const total = readAmount(raw.total);

  // Propina ya cobrada en el total: es una línea más y no se vuelve a sumar. Si va aparte, se sugiere 10%.
  const tip = tipAmount(raw.tip_suggested, itemsSum + discount_total) || read.filter(isTip).reduce((a, b) => a + b.line_total, 0);
  const tipIncluded = tip > 0 && total === itemsSum + discount_total + tip;
  if (tipIncluded) items.push({ name: "Propina incluida", qty: 1, unit_price: tip, line_total: tip });
  const computed = itemsSum + discount_total + (tipIncluded ? tip : 0);

  return {
    merchant: raw.merchant?.trim() || null,
    currency: currencyCode(raw.currency) ?? "CLP",
    items,
    discounts,
    subtotal: readAmount(raw.subtotal),
    discount_total,
    computed,
    total,
    tip_pct: tip > 0 && !tipIncluded ? 10 : 0,
    ok: total != null && computed === total && items.length > 0,
  };
}
