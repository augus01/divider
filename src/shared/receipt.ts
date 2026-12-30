// Normalización y validación de la transcripción. Todo cálculo y chequeo ocurre aquí en código.
// Sin dependencias: se comparte entre servidor y cliente.

import {
  currencyCode,
  deduplicateDiscounts,
  extractNameQtyPrefix,
  extractTipMoney,
  hasLeadingColumnQty,
  isNonBillableName,
  isProductMetadataLine,
  isTooLargeAmount,
  MAX_AMOUNT,
  mergeRawContinuations,
  parseAmount,
  parsePercent,
  parseQty,
  parseQtyInfo,
  readAmount,
  splitLineTotalQty,
  stripLeadingBarcode,
  type ParsedQty,
} from "./receiptParse.ts";

export { currencyCode, MAX_AMOUNT, parseAmount, parsePercent, parseQty, parseQtyInfo, type ParsedQty };

export type RawReceipt = {
  /** `false` cuando el lector dice que la foto no es una boleta. */
  is_receipt?: boolean;
  merchant?: string;
  currency?: string;
  items: { name: string; qty?: string; unit_price?: string; line_total?: string }[];
  discounts?: { name: string; amount: string }[];
  discounts_summary?: string;
  subtotal?: string;
  tax_net?: string;
  tax_iva?: string;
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
  /** Monto de propina en pesos (impreso o calculado desde porcentaje). */
  tip_amount: number;
  /** Monto fijo exacto de propina impreso en la boleta; `null` cuando rige `tip_pct` o no hay propina. */
  tip_fixed: number | null;
  /** Porcentaje de propina cuando no hay monto fijo impreso (`0` si rige `tip_fixed`). */
  tip_pct: number;
  issues: ReviewIssue[];
  ok: boolean;
};

const isExplicitZero = (input: string | undefined) => {
  const s = (input ?? "").trim();
  return s !== "" && parseAmount(s) === 0;
};

const isTipName = (it: { name: string }) => /\bpropina\b/i.test(it.name);

function extractTip(raw: RawReceipt, tipLines: number[], base: number) {
  const percentRe = /(\d+(?:[.,]\d+)?)\s*%/;
  const legacyPercent = raw.tip_suggested?.match(percentRe)?.[1];
  const directAmount = extractTipMoney(raw.tip_amount);
  const legacyAmount = extractTipMoney(raw.tip_suggested);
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
    return { tipAmount: 0, tipFixed: null as number | null, tipPct: 0 };
  }
  if (parsedAmount != null) {
    // Se toma directamente el monto sugerido impreso en la boleta sin aproximarlo mediante porcentaje.
    return { tipAmount: parsedAmount, tipFixed: parsedAmount, tipPct: 0 };
  }
  const tipPct = Math.min(100, Math.max(1, Math.round(parsedPercent ?? 0)));
  return { tipAmount: Math.round((base * tipPct) / 100), tipFixed: null as number | null, tipPct };
}

export function normalize(raw: RawReceipt): NormReceipt {
  const issues: ReviewIssue[] = [];
  const items: NormItem[] = [];
  const movedDiscounts: { name: string; amount: number }[] = [];
  const tipLines: number[] = [];

  const mergedRawItems = mergeRawContinuations(raw.items ?? []);
  const splitLeadingQty = hasLeadingColumnQty(mergedRawItems);

  for (const it of mergedRawItems) {
    const rawName = (it.name ?? "").trim();
    const qtyText = (it.qty ?? "").trim();
    const qtyInfo = parseQtyInfo(qtyText);
    const { qtyFromLine, unitFromLine, amountText } = splitLineTotalQty(it.line_total);
    let qty = qtyText ? qtyInfo.qty : (qtyFromLine ?? 1);
    let unit = readAmount(it.unit_price) ?? qtyInfo.unitFromQty ?? unitFromLine;
    const tooLargeLine = isTooLargeAmount(amountText);
    const parsedLine = readAmount(amountText);

    if (!rawName && parsedLine == null && unit == null) continue;
    if (isProductMetadataLine(rawName, parsedLine != null)) continue;
    let name = stripLeadingBarcode(rawName) || "Ítem";
    if (isNonBillableName(name)) continue;

    if (isTipName({ name })) {
      const tipVal = parsedLine ?? (unit != null ? unit * qty : null);
      if (tipVal != null && tipVal !== 0) tipLines.push(Math.abs(tipVal));
      continue;
    }

    if (isExplicitZero(amountText) && (unit == null || unit === 0)) continue;

    if (tooLargeLine) {
      issues.push({ code: "unreadable_item", message: `Monto fuera de rango en «${name}».` });
      continue;
    }

    if (!qtyText && qty === 1 && splitLeadingQty) {
      const lead = name.match(/^(\d{1,2})\s+([A-Za-zÁÉÍÓÚÑáéíóúñ].*)$/);
      if (lead) { qty = Number(lead[1]); name = lead[2].trim(); }
    }

    if (qty === 1) {
      const pref = extractNameQtyPrefix(name, parsedLine);
      if (pref) { qty = pref.qty; unit = unit ?? pref.unit; name = pref.name; }
    }

    const computedLine = unit != null ? readAmount(unit * qty) : null;
    const lineTotal = parsedLine ?? computedLine;

    if (lineTotal != null && lineTotal < 0) {
      movedDiscounts.push({ name, amount: lineTotal });
      continue;
    }

    if (qty === 1 && unit != null && unit > 0 && lineTotal != null && lineTotal > unit && lineTotal % unit === 0) {
      const inferred = lineTotal / unit;
      if (inferred >= 2 && inferred <= 99) qty = inferred;
    }

    let needs_review = false;
    let review_reason: string | null = null;
    if (lineTotal == null || lineTotal === 0) {
      needs_review = true;
      review_reason = "Monto no legible";
    } else if (!qtyInfo.valid) {
      needs_review = true;
      review_reason = "Cantidad por revisar";
    } else if (unit != null && unit > 0 && Math.abs(qty * unit - lineTotal) > 2) {
      needs_review = true;
      review_reason = "Cantidad × precio unitario no coincide con el monto";
    }

    items.push({
      name,
      qty,
      unit_price: unit != null && unit > 0 ? unit : null,
      line_total: lineTotal ?? 0,
      needs_review,
      review_reason,
    });
  }

  const rawDiscounts: { name: string; amount: number }[] = [...movedDiscounts];
  for (const d of raw.discounts ?? []) {
    const name = (d.name ?? "").trim() || "Descuento";
    const amt = readAmount(d.amount);
    if (amt == null || amt === 0) continue;
    if (isTipName({ name })) { tipLines.push(Math.abs(amt)); continue; }
    if (isNonBillableName(name)) continue;
    rawDiscounts.push({ name, amount: -Math.abs(amt) });
  }

  const itemsSum = items.reduce((a, b) => a + b.line_total, 0);
  const subtotal = readAmount(raw.subtotal);
  const taxNet = readAmount(raw.tax_net);
  const taxIva = readAmount(raw.tax_iva);
  const printedWithoutTip = readAmount(raw.total_without_tip);
  let printedTotal = readAmount(raw.total);

  const prelimBase = itemsSum + rawDiscounts.reduce((a, b) => a + b.amount, 0);
  const prelimTip = extractTip(raw, tipLines, prelimBase);
  const discounts = deduplicateDiscounts(rawDiscounts, raw.discounts_summary, {
    tipAmount: prelimTip.tipAmount,
    itemsSum,
    printedRefs: [printedWithoutTip, printedTotal, subtotal],
  });
  const discount_total = discounts.reduce((a, b) => a + b.amount, 0);
  const base = itemsSum + discount_total;

  // Protección contra Monto Neto / Total Afecto copiado por error en `total`.
  if (printedTotal != null && base > 0) {
    if (taxIva != null && taxIva > 0 && Math.abs(printedTotal + taxIva - base) <= 5 && Math.abs(printedTotal - base) > 5) {
      printedTotal = printedTotal + taxIva;
    } else if (taxNet != null && printedTotal === taxNet && subtotal != null && Math.abs(subtotal - base) <= 5) {
      printedTotal = subtotal;
    }
  }

  const { tipAmount, tipFixed, tipPct } = extractTip(raw, tipLines, base);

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
    const tipTol = tipAmount > 0 ? Math.max(10, Math.round(tipAmount * 0.02)) : 0;
    if (tipAmount > 0 && printedTotal === base + tipAmount) {
      total = base;
    } else if (tipAmount > 0 && printedTotal === base) {
      total = printedTotal;
    } else if (tipAmount > 0 && base > 0 && printedTotal > base && Math.abs(printedTotal - (base + tipAmount)) <= tipTol) {
      // El total impreso incluye propina pero con diferencia de redondeo (ej. propina redondeada a la decena).
      total = base;
      issues.push({
        code: "total_mismatch",
        message: "El total impreso no cuadra exactamente con consumo más propina.",
      });
    } else {
      total = printedTotal;
    }
  } else if (subtotal != null) {
    // Total final tapado o cortado: se usa el subtotal de consumo como respaldo.
    total = discount_total < 0 && subtotal === itemsSum ? subtotal + discount_total : subtotal;
  } else {
    total = null;
  }

  if (total == null) {
    issues.push({ code: "missing_total", message: "No se pudo leer el total de la boleta." });
  } else if (base !== total) {
    issues.push({ code: "total_mismatch", message: "La suma de ítems no coincide con el total impreso." });
  }

  if (subtotal != null && subtotal !== itemsSum && subtotal !== base && Math.abs(subtotal - itemsSum) > 5 && Math.abs(subtotal - base) > 5) {
    issues.push({ code: "subtotal_mismatch", message: "El subtotal impreso no coincide con los ítems leídos." });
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
    tip_fixed: tipFixed,
    tip_pct: tipPct,
    issues,
    ok: total != null && computed === total && items.length > 0 && !hasItemIssues && issues.length === 0,
  };
}
