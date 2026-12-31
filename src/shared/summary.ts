import { money } from "./format.ts";
import type { Locale } from "./locale.ts";

export type SummaryShare = { userId: string; name: string; amount: number };
export type SummaryTransfer = { fromId: string; fromName: string; toId: string; toName: string; amount: number };

export type SummaryInput = {
  merchant: string | null;
  currency: string;
  total: number;
  shares: SummaryShare[];
  transfers: SummaryTransfer[];
};

export type SummaryBankBlock = {
  payeeName: string;
  lines: string[];
};

export type SummaryResponse = {
  text: string;
  source: "bedrock" | "template";
};

/** Plantilla fija verificada para compartir por WhatsApp cuando Bedrock falla o altera un número. */
export function buildFixedSummary(input: SummaryInput, locale: Locale = "es"): string {
  const merchant = input.merchant?.trim();
  if (locale === "en") {
    const title = merchant ? `Summary for ${merchant}` : "Outing summary";
    const lines = [
      title,
      `Total: ${money(input.total, input.currency)}`,
      "",
      "Each person's share:",
      ...input.shares.map((s) => `- ${s.name}: ${money(s.amount, input.currency)}`),
      "",
    ];
    if (input.transfers.length === 0) {
      lines.push("Nobody owes anyone.");
    } else {
      lines.push("Who pays whom:");
      for (const t of input.transfers) {
        lines.push(`- ${t.fromName} pays ${t.toName}: ${money(t.amount, input.currency)}`);
      }
    }
    return lines.join("\n");
  }
  const title = merchant ? `Resumen de ${merchant}` : "Resumen de la salida";
  const lines = [
    title,
    `Total: ${money(input.total, input.currency)}`,
    "",
    "Cuánto pone cada uno:",
    ...input.shares.map((s) => `- ${s.name}: ${money(s.amount, input.currency)}`),
    "",
  ];
  if (input.transfers.length === 0) {
    lines.push("Nadie le debe a nadie.");
  } else {
    lines.push("Quién le paga a quién:");
    for (const t of input.transfers) {
      lines.push(`- ${t.fromName} a ${t.toName}: ${money(t.amount, input.currency)}`);
    }
  }
  return lines.join("\n");
}

function parseIntegerToken(token: string): number | null {
  if (/^\d{1,3}(?:\.\d{3})+$/.test(token)) return Number(token.replaceAll(".", ""));
  if (/^\d{1,3}(?:,\d{3})+$/.test(token)) return Number(token.replaceAll(",", ""));
  if (/^\d+$/.test(token)) return Number(token);
  return null;
}

function extractNumbers(text: string): { values: number[]; hasInvalidDecimal: boolean } {
  const values: number[] = [];
  let hasInvalidDecimal = false;
  // Detecta números con puntos o comas para rechazar decimales inventados o montos mal formateados.
  const matches = text.matchAll(/\d+(?:[.,]\d+)*/g);
  for (const match of matches) {
    const parsed = parseIntegerToken(match[0]);
    if (parsed === null || !Number.isSafeInteger(parsed)) {
      hasInvalidDecimal = true;
    } else {
      values.push(parsed);
    }
  }
  return { values, hasInvalidDecimal };
}

function stripKnownLabels(text: string, input: SummaryInput): string {
  let clean = text;
  const labels = [
    input.merchant?.trim(),
    ...input.shares.map((s) => s.name.trim()),
  ].filter((v): v is string => Boolean(v && /\d/.test(v)));
  // Quita primero etiquetas más largas para no partir coincidencias parciales.
  labels.sort((a, b) => b.length - a.length);
  for (const label of labels) {
    clean = clean.split(label).join(" ");
  }
  return clean;
}

/**
 * Comprueba que el texto redactado por el modelo conserve exactamente todos los montos calculados,
 * incluya a cada participante y no invente ni altere ningún número.
 */
export function verifySummaryNumbers(text: string, input: SummaryInput): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 1500) return false;
  if (/[[\]{}]/.test(trimmed)) return false;

  const lower = trimmed.toLowerCase();
  for (const share of input.shares) {
    if (!lower.includes(share.name.trim().toLowerCase())) return false;
  }

  const cleaned = stripKnownLabels(trimmed, input);
  const { values, hasInvalidDecimal } = extractNumbers(cleaned);
  if (hasInvalidDecimal) return false;

  const required: number[] = [
    input.total,
    ...input.shares.map((s) => s.amount),
    ...input.transfers.map((t) => t.amount),
  ];
  const allowed = new Set(required);
  for (const n of values) {
    if (!allowed.has(n)) return false;
  }

  const foundCounts = new Map<number, number>();
  for (const n of values) foundCounts.set(n, (foundCounts.get(n) ?? 0) + 1);

  const requiredCounts = new Map<number, number>();
  for (const n of required) requiredCounts.set(n, (requiredCounts.get(n) ?? 0) + 1);

  for (const [amount, needed] of requiredCounts) {
    if ((foundCounts.get(amount) ?? 0) < needed) return false;
  }
  return true;
}

/** Anexa datos bancarios de forma determinista solo cuando la persona elige incluirlos. */
export function appendBankDetails(baseText: string, blocks: SummaryBankBlock[], locale: Locale = "es"): string {
  const nonEmpty = blocks.filter((b) => b.lines.length > 0);
  if (nonEmpty.length === 0) return baseText;
  const heading = locale === "en" ? "Bank transfer details:" : "Datos para transferir:";
  const section = [
    heading,
    ...nonEmpty.flatMap((b) => [b.payeeName, ...b.lines, ""]),
  ].join("\n").trimEnd();
  return `${baseText.trimEnd()}\n\n${section}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
