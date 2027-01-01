import { receiptContributions, type Receipt, type Transfer } from "@/features/cuenta";
import { money } from "@/shared/format";
import type { Locale } from "@/shared/locale";

export type TransferContext = {
  amounts: Record<string, number>;
  receipts: Receipt[];
  hostId: string;
  uid: string;
  cur: string;
  nameOf: (userId: string) => string;
  receiptName: (receipt: Receipt) => string;
  locale?: Locale;
};

export type TransferBreakdown = {
  ownLine: string | null;
  byTransfer: string[][];
};

function joinNames(list: string[], locale: Locale) {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} ${locale === "en" ? "and" : "y"} ${list[list.length - 1]}`;
}

type PayerSummary = { paid: number; names: string[] };

function summarizePayers(ctx: TransferContext) {
  const { amounts, receipts, hostId, receiptName } = ctx;
  const contributions = receiptContributions(amounts, receipts);
  const byUser = new Map<string, PayerSummary>();
  receipts.forEach((r, i) => {
    const amount = contributions[i] ?? 0;
    if (amount <= 0) return;
    const payer = r.paid_by ?? hostId;
    const current = byUser.get(payer) ?? { paid: 0, names: [] };
    current.paid += amount;
    current.names.push(receiptName(r));
    byUser.set(payer, current);
  });
  return byUser;
}

function debtorLine(userId: string, ctx: TransferContext, byUser: Map<string, PayerSummary>) {
  const { amounts, uid, cur, nameOf, locale = "es" } = ctx;
  const due = amounts[userId] ?? 0;
  const summary = byUser.get(userId);
  const paid = summary?.paid ?? 0;
  const debt = Math.max(0, due - paid);
  const receipts = joinNames(summary?.names ?? [], locale);
  if (locale === "en") {
    const line = userId === uid
      ? paid > 0
        ? `Your share ${money(due, cur)} − paid ${money(paid, cur)} (${receipts}) = you still owe ${money(debt, cur)}.`
        : `Your share is ${money(due, cur)} and you did not pay any receipts.`
      : paid > 0
        ? `${nameOf(userId)}: share ${money(due, cur)} − paid ${money(paid, cur)} (${receipts}) = owes ${money(debt, cur)}.`
        : `${nameOf(userId)}'s share is ${money(due, cur)} and they did not pay any receipts.`;
    return { line, debt };
  }
  const line = userId === uid
    ? paid > 0
      ? `Tu parte ${money(due, cur)} − pagaste ${money(paid, cur)} (${receipts}) = te faltan ${money(debt, cur)}.`
      : `Tu parte es ${money(due, cur)} y no pagaste boletas.`
    : paid > 0
      ? `${nameOf(userId)}: su parte ${money(due, cur)} − pagó ${money(paid, cur)} (${receipts}) = debe transferir ${money(debt, cur)}.`
      : `La parte de ${nameOf(userId)} es ${money(due, cur)} y no pagó boletas.`;
  return { line, debt };
}

function creditorLine(userId: string, ctx: TransferContext, byUser: Map<string, PayerSummary>) {
  const { amounts, uid, cur, nameOf, locale = "es" } = ctx;
  const due = amounts[userId] ?? 0;
  const summary = byUser.get(userId);
  const paid = summary?.paid ?? 0;
  const credit = Math.max(0, paid - due);
  const receipts = joinNames(summary?.names ?? [], locale);
  if (locale === "en") {
    const line = userId === uid
      ? due > 0
        ? `You paid ${money(paid, cur)} (${receipts}) − your share ${money(due, cur)} = you are owed ${money(credit, cur)}.`
        : `You paid ${money(paid, cur)} (${receipts}) with no items = you are owed ${money(credit, cur)}.`
      : due > 0
        ? `${nameOf(userId)} paid ${money(paid, cur)} (${receipts}) − share ${money(due, cur)} = owed ${money(credit, cur)}.`
        : `${nameOf(userId)} paid ${money(paid, cur)} (${receipts}) with no items = owed ${money(credit, cur)}.`;
    return { line, credit };
  }
  const line = userId === uid
    ? due > 0
      ? `Pagaste ${money(paid, cur)} (${receipts}) − tu parte ${money(due, cur)} = te deben transferir ${money(credit, cur)}.`
      : `Pagaste ${money(paid, cur)} (${receipts}) y no tuviste consumo = te deben transferir ${money(credit, cur)}.`
    : due > 0
      ? `${nameOf(userId)} pagó ${money(paid, cur)} (${receipts}) − su parte ${money(due, cur)} = le deben transferir ${money(credit, cur)}.`
      : `${nameOf(userId)} pagó ${money(paid, cur)} (${receipts}) y no tuvo consumo = le deben transferir ${money(credit, cur)}.`;
  return { line, credit };
}

function partialLine(transfer: Transfer, fromDebt: number, toCredit: number, ctx: TransferContext): string | null {
  if (!(transfer.amount < fromDebt && transfer.amount < toCredit)) return null;
  const { uid, cur, locale = "es" } = ctx;
  if (locale === "en") {
    return transfer.from === uid
      ? `This transfer covers ${money(transfer.amount, cur)} of the ${money(fromDebt, cur)} you owe.`
      : transfer.to === uid
        ? `This transfer covers ${money(transfer.amount, cur)} of the ${money(toCredit, cur)} owed to you.`
        : `This transfer covers ${money(transfer.amount, cur)} of the remaining balance.`;
  }
  return transfer.from === uid
    ? `Esta transferencia cubre ${money(transfer.amount, cur)} de tus ${money(fromDebt, cur)} pendientes.`
    : transfer.to === uid
      ? `Esta transferencia cubre ${money(transfer.amount, cur)} de los ${money(toCredit, cur)} que te deben transferir.`
      : `Esta transferencia cubre ${money(transfer.amount, cur)} del saldo pendiente.`;
}

/** Explica en frases breves por qué una transferencia tiene ese monto (consumo y boletas pagadas por cada lado). */
export function explainTransfer(transfer: Transfer, ctx: TransferContext): string[] {
  const byUser = summarizePayers(ctx);
  const from = debtorLine(transfer.from, ctx, byUser);
  const to = creditorLine(transfer.to, ctx, byUser);
  const partial = partialLine(transfer, from.debt, to.credit, ctx);
  return partial ? [from.line, to.line, partial] : [from.line, to.line];
}

/**
 * Explica el saldo propio una sola vez y, para cada transferencia, muestra solo la explicación
 * de la contraparte (más la aclaración de cobertura parcial si corresponde), evitando repeticiones.
 */
export function explainTransfers(transfers: readonly Transfer[], ctx: TransferContext): TransferBreakdown {
  if (!transfers.length) return { ownLine: null, byTransfer: [] };
  const byUser = summarizePayers(ctx);
  const { uid } = ctx;
  const firstOwn = transfers.find((t) => t.from === uid || t.to === uid);
  const ownLine = firstOwn
    ? (firstOwn.from === uid ? debtorLine(uid, ctx, byUser).line : creditorLine(uid, ctx, byUser).line)
    : null;

  const byTransfer = transfers.map((transfer) => {
    const from = debtorLine(transfer.from, ctx, byUser);
    const to = creditorLine(transfer.to, ctx, byUser);
    const partial = partialLine(transfer, from.debt, to.credit, ctx);
    const lines = transfer.from === uid
      ? [to.line]
      : transfer.to === uid
        ? [from.line]
        : [from.line, to.line];
    return partial ? [...lines, partial] : lines;
  });

  return { ownLine, byTransfer };
}
