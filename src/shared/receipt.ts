// Normalización y validación de la transcripción. Todo cálculo y chequeo ocurre aquí en código.
// Sin dependencias: se comparte entre servidor y cliente.

export type RawReceipt = {
  /** `false` cuando el lector dice que la foto no es una boleta. */
  is_receipt?: boolean;
  merchant?: string;
  currency?: string;
  items: { name: string; qty?: string; unit_price?: string; line_total?: string }[];
  discounts?: { name: string; amount: string }[];
  subtotal?: string;
  total_without_tip?: string;
  tip_amount?: string;
  tip_percent?: string;
  /** Compatibilidad con transcripciones anteriores. */
  tip_suggested?: string;
  total?: string;
};

export type ReviewIssue = {
  code:
    | "unreadable_item"
    | "missing_total"
    | "subtotal_mismatch"
    | "total_mismatch"
    | "tip_mismatch";
  message: string;
};

export type NormItem = {
  name: string;
  qty: number;
  unit_price: number | null;
  line_total: number;
  needs_review: boolean;
  review_reason: string | null;
};

export type NormReceipt = {
  merchant: string | null;
  currency: string;
  items: NormItem[];
  discounts: { name: string; amount: number }[];
  subtotal: number | null;
  discount_total: number;
  computed: number;
  total: number | null;
  tip_amount: number;
  tip_pct: number;
  issues: ReviewIssue[];
  ok: boolean;
};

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

function isTooLargeAmount(input: string | number | null | undefined): boolean {
  const amount = parseAmount(input);
  return amount != null && Math.abs(amount) > MAX_AMOUNT;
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

export type ParsedQty = {
  qty: number;
  unitFromQty: number | null;
  valid: boolean;
};

/**
 * Interpreta una cantidad impresa sin adivinar:
 * - vacío → 1 (válido, no estaba impresa)
 * - "2", "x 2", "×2", "2 uds" → 2
 * - "2X1.490" → qty 2 y precio unitario 1490
 * - "0.764 KG", "0,5 kg", "0.764" → peso (qty 1, válido)
 * - cualquier otro valor fuera de 1..9999 → qty 1, marcado por revisar (`valid: false`)
 */
export function parseQtyInfo(input?: string): ParsedQty {
  const s = (input ?? "").trim();
  if (!s) return { qty: 1, unitFromQty: null, valid: true };
  // Pesos o fracciones decimales (ej: "x 0.764 KG", "0,764", "1.25 kg"): no son cantidad de unidades.
  if (/(?:kg|gr|g|ml|lt|l)\b/i.test(s) || /^[x×*]?\s*\d+[.,]\d+\s*$/i.test(s)) {
    return { qty: 1, unitFromQty: null, valid: true };
  }
  // Formato "2X1.490" o "2 x $1.490": cantidad + precio unitario.
  const pair = s.match(/^(\d+)\s*[x×*]\s*\$?\s*([\d.,]+)$/i);
  if (pair) {
    const qty = Number(pair[1]);
    const unit = readAmount(pair[2]);
    if (Number.isInteger(qty) && qty > 0 && qty <= 9999) {
      return { qty, unitFromQty: unit != null && unit > 0 ? unit : null, valid: true };
    }
    return { qty: 1, unitFromQty: null, valid: false };
  }
  const simple = s.match(/^(?:[x×*]\s*)?(\d+)(?:\s*(?:[x×*]|uds?\.?|unid(?:ades)?\.?))?$/i);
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

const isExplicitZero = (input: string | undefined) => {
  const s = (input ?? "").trim();
  if (!s) return false;
  return parseAmount(s) === 0;
};

const isTipName = (it: { name: string }) => /\bpropina\b/i.test(it.name);

function extractTip(raw: RawReceipt, tipLines: number[], base: number) {
  const percentRe = /(\d+(?:[.,]\d+)?)\s*%/;
  const legacyPercent = raw.tip_suggested?.match(percentRe)?.[1];
  const legacyAmount = readAmount(raw.tip_suggested?.replace(percentRe, ""));

  const directAmount = readAmount(raw.tip_amount);
  const printedPercent = parsePercent(raw.tip_percent) ?? parsePercent(legacyPercent);

  let lineAmount = 0;
  let linePercent: number | null = null;
  for (const val of tipLines) {
    if (val <= 0) continue;
    // Un «10» suelto en una línea de propina es el porcentaje, no pesos.
    if (val <= 100 && val * 100 < base) {
      linePercent = linePercent ?? val;
    } else {
      lineAmount += val;
    }
  }

  const parsedAmount = (directAmount != null && directAmount > 0 ? directAmount : null)
    ?? (legacyAmount != null && legacyAmount > 0 ? legacyAmount : null)
    ?? (lineAmount > 0 ? lineAmount : null);
  const parsedPercent = (printedPercent != null && printedPercent > 0 ? printedPercent : null)
    ?? (linePercent != null && linePercent > 0 ? linePercent : null);

  if (parsedAmount == null && parsedPercent == null) {
    return { tipAmount: 0, tipPct: 0, tipMismatch: false };
  }

  if (parsedAmount != null) {
    if (parsedPercent != null && base > 0) {
      const expected = Math.round((base * parsedPercent) / 100);
      if (Math.abs(expected - parsedAmount) <= 10) {
        return {
          tipAmount: parsedAmount,
          tipPct: Math.min(100, Math.max(1, Math.round(parsedPercent))),
          tipMismatch: false,
        };
      }
      const derivedPct = Math.min(100, Math.max(1, Math.round((parsedAmount * 100) / base)));
      return { tipAmount: parsedAmount, tipPct: derivedPct, tipMismatch: true };
    }
    const derivedPct = base > 0
      ? Math.min(100, Math.max(1, Math.round((parsedAmount * 100) / base)))
      : (parsedPercent != null ? Math.min(100, Math.max(1, Math.round(parsedPercent))) : 10);
    const derivedExpected = base > 0 ? Math.round((base * derivedPct) / 100) : parsedAmount;
    const tipMismatch = base > 0 && Math.abs(derivedExpected - parsedAmount) > 10;
    return { tipAmount: parsedAmount, tipPct: derivedPct, tipMismatch };
  }

  const tipPct = Math.min(100, Math.max(1, Math.round(parsedPercent ?? 0)));
  const tipAmount = Math.round((base * tipPct) / 100);
  return { tipAmount, tipPct, tipMismatch: false };
}

export function normalize(raw: RawReceipt): NormReceipt {
  const issues: ReviewIssue[] = [];
  const items: NormItem[] = [];
  const movedDiscounts: { name: string; amount: number }[] = [];
  const tipLines: number[] = [];

  for (const it of raw.items ?? []) {
    const rawName = (it.name ?? "").trim();
    const name = rawName || "Ítem";
    const qtyInfo = parseQtyInfo(it.qty);
    const unit = readAmount(it.unit_price) ?? qtyInfo.unitFromQty;
    const tooLargeLine = isTooLargeAmount(it.line_total);
    const parsedLine = readAmount(it.line_total);

    // Una fila completamente vacía (sin nombre ni monto) no es un ítem real.
    if (!rawName && parsedLine == null && unit == null) continue;

    if (isTipName({ name })) {
      const tipVal = parsedLine ?? (unit != null ? unit * qtyInfo.qty : null);
      if (tipVal != null && tipVal !== 0) tipLines.push(Math.abs(tipVal));
      continue;
    }

    // Líneas explícitas de $0 (modificadores/acompañamientos) se omiten limpiamente.
    if (isExplicitZero(it.line_total) && (unit == null || unit === 0)) continue;

    // Montos fuera de rango se descartan como no leídos y se marcan para revisión.
    if (tooLargeLine) {
      issues.push({ code: "unreadable_item", message: `Monto fuera de rango en «${name}».` });
      continue;
    }

    // Si solo viene precio unitario y cantidad, el código calcula el total de la línea.
    const computedLine = unit != null ? readAmount(unit * qtyInfo.qty) : null;
    const lineTotal = parsedLine ?? computedLine;

    // Una línea negativa en `items` (ej. rebaja de supermercado) pasa a `discounts`.
    if (lineTotal != null && lineTotal < 0) {
      movedDiscounts.push({ name, amount: lineTotal });
      continue;
    }

    let needs_review = false;
    let review_reason: string | null = null;

    if (lineTotal == null || lineTotal === 0) {
      needs_review = true;
      review_reason = "Monto no legible";
    } else if (!qtyInfo.valid) {
      needs_review = true;
      review_reason = "Cantidad por revisar";
    } else if (unit != null && unit > 0 && qtyInfo.qty * unit !== lineTotal) {
      needs_review = true;
      review_reason = "Cantidad × precio unitario no coincide con el monto";
    }

    items.push({
      name,
      qty: qtyInfo.qty,
      unit_price: unit != null && unit > 0 ? unit : null,
      line_total: lineTotal ?? 0,
      needs_review,
      review_reason,
    });
  }

  const discounts: { name: string; amount: number }[] = [...movedDiscounts];
  for (const d of raw.discounts ?? []) {
    const name = (d.name ?? "").trim() || "Descuento";
    const amt = readAmount(d.amount);
    if (amt == null || amt === 0) continue;
    if (isTipName({ name })) {
      tipLines.push(Math.abs(amt));
      continue;
    }
    discounts.push({ name, amount: -Math.abs(amt) });
  }

  const itemsSum = items.reduce((a, b) => a + b.line_total, 0);
  const discount_total = discounts.reduce((a, b) => a + b.amount, 0); // negativo
  const base = itemsSum + discount_total;

  const subtotal = readAmount(raw.subtotal);
  const printedWithoutTip = readAmount(raw.total_without_tip);
  const printedTotal = readAmount(raw.total);

  const { tipAmount, tipPct, tipMismatch } = extractTip(raw, tipLines, base);

  let total: number | null;
  if (printedWithoutTip != null) {
    total = printedWithoutTip;
    if (printedTotal != null && tipAmount > 0 && printedTotal !== printedWithoutTip + tipAmount) {
      issues.push({
        code: "total_mismatch",
        message: "El total con propina no coincide exactamente con total + propina.",
      });
    }
  } else if (printedTotal != null) {
    if (tipAmount > 0 && printedTotal === base + tipAmount) {
      total = base;
    } else if (tipAmount > 0 && printedTotal === base) {
      total = printedTotal;
    } else if (
      tipAmount > 0 &&
      subtotal != null &&
      subtotal + discount_total === base &&
      printedTotal > base &&
      Math.abs(printedTotal - (base + tipAmount)) < tipAmount
    ) {
      // El total impreso incluye propina pero con diferencia de redondeo (ej. boleta redondeada).
      total = base;
      issues.push({
        code: "total_mismatch",
        message: "El total impreso no cuadra exactamente con consumo más propina.",
      });
    } else {
      total = printedTotal;
    }
  } else {
    total = null;
  }

  if (total == null) {
    issues.push({ code: "missing_total", message: "No se pudo leer el total de la boleta." });
  } else if (base !== total) {
    issues.push({ code: "total_mismatch", message: "La suma de ítems no coincide con el total impreso." });
  }

  if (subtotal != null && subtotal !== itemsSum && subtotal !== base) {
    issues.push({ code: "subtotal_mismatch", message: "El subtotal impreso no coincide con los ítems leídos." });
  }

  if (tipMismatch) {
    issues.push({ code: "tip_mismatch", message: "La propina impresa no coincide con el porcentaje sobre el neto." });
  }

  const computed = base;
  const hasItemIssues = items.some((it) => it.needs_review);

  return {
    merchant: raw.merchant?.trim() || null,
    currency: currencyCode(raw.currency) ?? "CLP",
    items,
    discounts,
    subtotal,
    discount_total,
    computed,
    total,
    tip_amount: tipAmount,
    tip_pct: tipPct,
    issues,
    ok: total != null && computed === total && items.length > 0 && !hasItemIssues && issues.length === 0,
  };
}
