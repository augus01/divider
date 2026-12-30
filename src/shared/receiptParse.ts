// Funciones puras de parseo y filtrado de transcripciones OCR. Sin dependencias.

const currencyCodes = new Set(Intl.supportedValuesOf?.("currency") ?? ["CLP"]);
const WEIGHT_OR_VOLUME = /\b(?:kg|kilo|kilos|gr|grs|g|mg|ml|cc|lt|lts|l)\b/i;
const PAYMENT_LINE = /\b(?:t\.?\s*cr[eé]dito|t\.?\s*d[eé]bito|tar\.?\s*cr[eé]dito|tar\.?\s*d[eé]bito|tarjeta|efectivo|vuelto|total\s+pagos?|por\s+pagar\s+tarjeta|x\s*pag\.?\s*tarj\.?|redcompra|transbank|cambio)\b/i;
const TAX_LINE = /^(?:monto\s+neto|total\s+neto|neto|total\s+afecto|monto\s+afecto|total\s+exento|monto\s+exento|total\s+iva|iva(?:\s*\(?\s*19(?:[.,]0+)?\s*%?\)?)?|el\s+iva\b.*)\s*\$?$/i;
const NOISE_LINE = /\b(?:acumulaci[oó]n\s+mi\s+club|total\s+acumulado|puntos\s+cencosud|total\s*\/\s*comensal|n[uú]mero\s+de\s+art[ií]culos|total\s+n[uú]mero\s+de\s+artic)\b/i;
const DISCOUNT_SUMMARY_LINE = /^(?:total\s+)?descuentos?(?:\s+de\s+client(?:e)?)?\s*\$?$/i;

export const MAX_AMOUNT = 100_000_000;

export function currencyCode(input: unknown): string | undefined {
  if (typeof input !== "string") return;
  const trimmed = input.trim();
  if (!/^[A-Za-z]{3}$/.test(trimmed)) return;
  const code = trimmed.toUpperCase();
  return currencyCodes.has(code) ? code : undefined;
}

/** "$ 12.990" → 12990 · "12,990" → 12990 · "1.234,50" → 1235 · "-3.000" / "(3.000)" → -3000 */
export function parseAmount(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === "number") return Math.round(input);
  const s = input.trim();
  if (!s) return null;
  const negative = /^-|-$|^\(.*\)$/.test(s.replace(/\s|\$/g, ""));
  let body = s.replace(/[^\d.,]/g, "").replace(/[.,]+$/, "");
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

/** Un monto leído de la foto que pasa del máximo es una mala lectura: cuenta como no leído. */
export function readAmount(input: string | number | null | undefined): number | null {
  const amount = parseAmount(input);
  return amount != null && Math.abs(amount) > MAX_AMOUNT ? null : amount;
}

export function isTooLargeAmount(input: string | number | null | undefined): boolean {
  const amount = parseAmount(input);
  return amount != null && Math.abs(amount) > MAX_AMOUNT;
}

export type ParsedQty = {
  qty: number;
  unitFromQty: number | null;
  valid: boolean;
};

/**
 * Interpreta una cantidad impresa sin adivinar:
 * - vacío → 1 (válido, no estaba impresa)
 * - "2", "x 2", "×2", "2 uds", "x 2 $5,580" → 2
 * - "2X1.490", "2 X $1.000", "3 pc @ 8.490", "1x3490c/u" → qty + precio unitario
 * - "0.764 KG", "0,256 KG X $9.160", "0.764" → peso (qty 1, válido)
 * - cualquier otro valor fuera de 1..9999 → qty 1, marcado por revisar (`valid: false`)
 */
export function parseQtyInfo(input?: string): ParsedQty {
  const s = (input ?? "").trim();
  if (!s) return { qty: 1, unitFromQty: null, valid: true };
  if (WEIGHT_OR_VOLUME.test(s) || /^[x×*]?\s*\d+[.,]\d+\s*$/i.test(s)) {
    return { qty: 1, unitFromQty: null, valid: true };
  }
  // Formatos "2X1.490", "2 X $1.000", "3 pc @ 8.490", "1x3490c/u".
  const pair = s.match(/^(\d+)\s*(?:[x×*]|pc\s*@|@)\s*\$?\s*([\d.,]+)(?:\s*c\/u)?$/i);
  if (pair) {
    const qty = Number(pair[1]);
    const unit = readAmount(pair[2]);
    if (Number.isInteger(qty) && qty > 0 && qty <= 9999) {
      return { qty, unitFromQty: unit != null && unit > 0 ? unit : null, valid: true };
    }
    return { qty: 1, unitFromQty: null, valid: false };
  }
  // Formato "x 2 $5,580" (el monto es total de línea, no precio unitario).
  const prefixedTotal = s.match(/^[x×*]\s*(\d+)\s+\$\s*[\d.,]+$/i);
  if (prefixedTotal) {
    const qty = Number(prefixedTotal[1]);
    if (Number.isInteger(qty) && qty > 0 && qty <= 9999) {
      return { qty, unitFromQty: null, valid: true };
    }
  }
  const simple = s.match(/^(?:[x×*]\s*)?(\d+)(?:\s*(?:[x×*]|uds?\.?|unid(?:ades)?\.?|pc))?$/i);
  if (simple) {
    const qty = Number(simple[1]);
    if (Number.isInteger(qty) && qty > 0 && qty <= 9999) {
      return { qty, unitFromQty: null, valid: true };
    }
  }
  return { qty: 1, unitFromQty: null, valid: false };
}

export function parseQty(input?: string): number {
  return parseQtyInfo(input).qty;
}

/** "10%" · "10,00 %" · "10" → 10; vacío o inválido → null. */
export function parsePercent(input?: string): number | null {
  const s = (input ?? "").trim();
  if (!s) return null;
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*%?/);
  if (!m) return null;
  const value = Number(m[1].replace(",", "."));
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

/** Extrae el monto en pesos de un texto de propina sin concatenar porcentajes previos (ej. "PROPINA SUGERIDA 10 $1.699" → 1699). */
export function extractTipMoney(input: string | undefined): number | null {
  if (!input) return null;
  const cleaned = input.replace(/\d+(?:[.,]\d+)?\s*%/g, " ");
  const withCurrency = [...cleaned.matchAll(/\$\s*\d[\d.,]*/g)];
  if (withCurrency.length > 0) {
    const val = readAmount(withCurrency[withCurrency.length - 1][0]);
    return val != null ? Math.max(0, val) : null;
  }
  const tokens = [...cleaned.matchAll(/\d[\d.,]*/g)];
  if (tokens.length === 0) return null;
  const val = readAmount(tokens[tokens.length - 1][0]);
  return val != null ? Math.max(0, val) : null;
}

export const isNonBillableName = (name: string) =>
  PAYMENT_LINE.test(name) || TAX_LINE.test(name.trim()) || NOISE_LINE.test(name);

/** Extrae prefijo "2X750 PROTTZOSFRUT" solo si cantidad × precio coincide con el monto de la línea. */
export function extractNameQtyPrefix(name: string, lineTotal: number | null) {
  if (lineTotal == null || lineTotal <= 0) return null;
  const m = name.match(/^(\d{1,3})\s*[x×]\s*\$?\s*(\d[\d.,]*)\s+(.+)$/i);
  if (!m) return null;
  const qty = Number(m[1]);
  const unit = readAmount(m[2]);
  if (qty < 2 || qty > 99 || unit == null || unit <= 0 || Math.abs(qty * unit - lineTotal) > 2) return null;
  return { qty, unit, name: m[3].trim() };
}

/** Elimina líneas resumen duplicadas dentro de `discounts` y usa `discounts_summary` solo si no hay detalle. */
export function deduplicateDiscounts(
  rawList: { name: string; amount: number }[],
  summaryText: string | undefined,
): { name: string; amount: number }[] {
  const list = [...rawList];
  if (list.length >= 2) {
    const summaryIndex = list.findIndex((entry, idx) => {
      if (!DISCOUNT_SUMMARY_LINE.test(entry.name.trim())) return false;
      const othersSum = list.reduce((acc, other, i) => (i === idx ? acc : acc + Math.abs(other.amount)), 0);
      return Math.abs(entry.amount) === othersSum;
    });
    if (summaryIndex >= 0) list.splice(summaryIndex, 1);
  }
  if (list.length === 0 && summaryText) {
    const summaryAmount = readAmount(summaryText);
    if (summaryAmount != null && summaryAmount !== 0) {
      list.push({ name: "Descuentos", amount: -Math.abs(summaryAmount) });
    }
  }
  return list;
}
