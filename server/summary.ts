import type { IncomingMessage, ServerResponse } from "node:http";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { money } from "../src/shared/format.ts";
import { parseLocale, type Locale } from "../src/shared/locale.ts";
import { settleUp, type SettleReceipt } from "../src/shared/settle.ts";
import { buildFixedSummary, verifySummaryNumbers, type SummaryInput } from "../src/shared/summary.ts";
import { consumeRateLimit, userData, type Backend } from "./auth/backend.ts";
import { getSession, getUserToken, rateSubject } from "./auth/session.ts";
import { HttpError, json, readBody } from "./http.ts";
import { emitMetrics } from "./metrics.ts";
import { resolveBedrockConfig, type BedrockUsage } from "./receipts/services.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const SUMMARY_SYSTEM: Record<Locale, string> = {
  es: [
    "Redactas resúmenes cortos de cuentas divididas para enviar por WhatsApp en español de Chile.",
    "Usa tono cercano, claro y breve, con tuteo, sin emojis, sin signos de exclamación y sin inventar información.",
    "Copia cada monto exacto tal como viene en los datos entregados. No agregues ni cambies ningún número, ni menciones cantidad de personas.",
    "No incluyas datos bancarios ni inventes cuentas.",
  ].join(" "),
  en: [
    "You write short split-bill summaries ready to send on WhatsApp in natural English.",
    "Use a friendly, clear, concise tone with no emojis, no exclamation marks, and no invented information.",
    "Copy every exact amount as given in the data. Do not add or change any number, and do not mention the number of people.",
    "Do not include bank details or invent accounts.",
  ].join(" "),
};

export type SummaryDrafter = (input: SummaryInput, locale?: Locale) => Promise<{ text: string; usage?: BedrockUsage } | null>;

type BillRow = { id: string; host_id: string; status: string; merchant: string | null; currency: string };
type MemberRow = { user_id: string; name: string; amount_due: number | null };

function buildPrompt(input: SummaryInput, locale: Locale): string {
  if (locale === "en") {
    const lines = [
      `Place: ${input.merchant?.trim() || "Unnamed"}`,
      `Total: ${money(input.total, input.currency)}`,
      "Each person's share:",
      ...input.shares.map((s) => `- ${s.name}: ${money(s.amount, input.currency)}`),
    ];
    if (input.transfers.length === 0) {
      lines.push("Transfers: nobody owes anyone.");
    } else {
      lines.push("Who pays whom:");
      for (const t of input.transfers) {
        lines.push(`- ${t.fromName} pays ${money(t.amount, input.currency)} to ${t.toName}`);
      }
    }
    lines.push("Write a brief, natural message to copy and send on WhatsApp using these exact names and amounts.");
    return lines.join("\n");
  }
  const lines = [
    `Local: ${input.merchant?.trim() || "Sin nombre"}`,
    `Total: ${money(input.total, input.currency)}`,
    "Cuánto pone cada uno:",
    ...input.shares.map((s) => `- ${s.name}: ${money(s.amount, input.currency)}`),
  ];
  if (input.transfers.length === 0) {
    lines.push("Transferencias: nadie le debe a nadie.");
  } else {
    lines.push("Quién le paga a quién:");
    for (const t of input.transfers) {
      lines.push(`- ${t.fromName} le paga ${money(t.amount, input.currency)} a ${t.toName}`);
    }
  }
  lines.push("Redacta un mensaje breve y natural para copiar y mandar por WhatsApp usando exactamente estos nombres y montos.");
  return lines.join("\n");
}

export function defaultSummaryDrafter(config: Backend): SummaryDrafter {
  const isLocal = process.env.DIVIDER_LOCAL_RECEIPTS === "1" && !process.env.AMPLIFY_DEPLOYMENT_ID &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.url).hostname);
  const { bedrockRegion, model } = resolveBedrockConfig();
  if (isLocal || !bedrockRegion) return async () => null;

  return async (input, locale = "es") => {
    const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });
    const command = new ConverseCommand({
      modelId: model,
      system: [{ text: SUMMARY_SYSTEM[locale] }],
      messages: [{ role: "user", content: [{ text: buildPrompt(input, locale) }] }],
      inferenceConfig: { maxTokens: 600, temperature: 0.3 },
    });
    const result = await bedrock.send(command, { abortSignal: AbortSignal.timeout(12000) });
    const text = result.output?.message?.content
      ?.map((block) => block.text ?? "")
      .join("")
      .trim() ?? "";
    const usage = result.usage
      ? { inputTokens: result.usage.inputTokens ?? 0, outputTokens: result.usage.outputTokens ?? 0 }
      : undefined;
    return text ? { text, usage } : null;
  };
}

export async function draftVerifiedSummary(input: SummaryInput, drafter: SummaryDrafter, locale: Locale = "es") {
  const fallback = buildFixedSummary(input, locale);
  try {
    const draft = await drafter(input, locale);
    if (draft?.usage) {
      emitMetrics({
        BedrockInputTokens: draft.usage.inputTokens,
        BedrockOutputTokens: draft.usage.outputTokens,
      });
    }
    if (draft?.text && verifySummaryNumbers(draft.text, input)) {
      return { text: draft.text.trim(), source: "bedrock" as const };
    }
  } catch {
    // Si Bedrock falla o vence el tiempo, se usa la plantilla fija verificada.
  }
  return { text: fallback, source: "template" as const };
}

async function readRequestedLocale(req: IncomingMessage): Promise<Locale> {
  try {
    const raw = await readBody(req, 4096);
    if (!raw.length) return "es";
    const parsed = JSON.parse(raw.toString("utf8")) as { locale?: string };
    return parseLocale(parsed.locale) ?? "es";
  } catch {
    return "es";
  }
}

export async function sendBillSummary(
  config: Backend,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  makeDrafter = defaultSummaryDrafter,
) {
  const [billId, operation, extra] = url.pathname.slice("/api/bills/".length).split("/");
  if (req.method !== "POST" || operation !== "summary" || extra !== undefined || !uuid.test(billId)) {
    throw new HttpError(404, "Ruta no disponible.");
  }

  const uid = await getSession(config, req);
  if (!uid) throw new HttpError(401, "Tu sesión venció.");
  const token = await getUserToken(config, req);
  await consumeRateLimit(config, "summary", rateSubject(req));
  const locale = await readRequestedLocale(req);

  const [billRes, membersRes, receiptsRes] = await Promise.all([
    userData(config, token, `bills?id=eq.${billId}&select=id,host_id,status,merchant,currency`),
    userData(config, token, `bill_members?bill_id=eq.${billId}&select=user_id,name,amount_due&order=joined_at,user_id`),
    userData(config, token, `receipts?bill_id=eq.${billId}&status=eq.open&select=id,bill_id,status,split_mode,merchant,total,parse_ok,tip_pct,tip_amount,paid_by&order=created_at,id`),
  ]);
  if (!billRes.ok || !membersRes.ok || !receiptsRes.ok) {
    throw new HttpError(502, "No pudimos leer la salida.");
  }

  const bill = (await billRes.json() as BillRow[])[0];
  const members = await membersRes.json() as MemberRow[];
  const receipts = await receiptsRes.json() as SettleReceipt[];
  if (!bill) throw new HttpError(404, "No encontramos esa salida.");
  if (!members.some((m) => m.user_id === uid)) {
    throw new HttpError(403, "Solo quienes están en la salida pueden compartir el resumen.");
  }
  if (bill.status !== "closed") {
    throw new HttpError(409, "Primero hay que cerrar la salida.");
  }

  const fallbackMember = locale === "en" ? "Member" : "Integrante";
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const amounts: Record<string, number> = Object.fromEntries(
    members.map((m) => [m.user_id, Math.max(0, m.amount_due ?? 0)]),
  );
  const total = Object.values(amounts).reduce((sum, n) => sum + n, 0);
  const transfers = settleUp(amounts, receipts, bill.host_id).map((t) => ({
    fromId: t.from,
    fromName: nameOf.get(t.from) ?? fallbackMember,
    toId: t.to,
    toName: nameOf.get(t.to) ?? fallbackMember,
    amount: t.amount,
  }));

  const input: SummaryInput = {
    merchant: bill.merchant,
    currency: bill.currency,
    total,
    shares: members.map((m) => ({ userId: m.user_id, name: m.name, amount: amounts[m.user_id] ?? 0 })),
    transfers,
  };

  const result = await draftVerifiedSummary(input, makeDrafter(config), locale);
  json(res, 200, result);
}
