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

function joinNames(list: string[], locale: Locale) {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} ${locale === "en" ? "and" : "y"} ${list[list.length - 1]}`;
}

type PayerSummary = { paid: number; names: string[] };

/** Explica en frases breves por qué una transferencia tiene ese monto (consumo y boletas pagadas por cada lado). */
export function explainTransfer(transfer: Transfer, ctx: TransferContext): string[] {
  const { amounts, receipts, hostId, uid, cur, nameOf, receiptName, locale = "es" } = ctx;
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

  const fromDue = amounts[transfer.from] ?? 0;
  const fromSummary = byUser.get(transfer.from);
  const fromPaid = fromSummary?.paid ?? 0;
  const fromDebt = Math.max(0, fromDue - fromPaid);
  const fromReceipts = joinNames(fromSummary?.names ?? [], locale);

  const toDue = amounts[transfer.to] ?? 0;
  const toSummary = byUser.get(transfer.to);
  const toPaid = toSummary?.paid ?? 0;
  const toCredit = Math.max(0, toPaid - toDue);
  const toReceipts = joinNames(toSummary?.names ?? [], locale);

  if (locale === "en") {
    const fromLine = transfer.from === uid
      ? fromPaid > 0
        ? `Your share ${money(fromDue, cur)} − paid ${money(fromPaid, cur)} (${fromReceipts}) = you still owe ${money(fromDebt, cur)}.`
        : `Your share is ${money(fromDue, cur)} and you did not pay any receipts.`
      : fromPaid > 0
        ? `${nameOf(transfer.from)}: share ${money(fromDue, cur)} − paid ${money(fromPaid, cur)} (${fromReceipts}) = owes ${money(fromDebt, cur)}.`
        : `${nameOf(transfer.from)}'s share is ${money(fromDue, cur)} and they did not pay any receipts.`;

    const toLine = transfer.to === uid
      ? toDue > 0
        ? `You paid ${money(toPaid, cur)} (${toReceipts}) − your share ${money(toDue, cur)} = you are owed ${money(toCredit, cur)}.`
        : `You paid ${money(toPaid, cur)} (${toReceipts}) with no items = you are owed ${money(toCredit, cur)}.`
      : toDue > 0
        ? `${nameOf(transfer.to)} paid ${money(toPaid, cur)} (${toReceipts}) − share ${money(toDue, cur)} = owed ${money(toCredit, cur)}.`
        : `${nameOf(transfer.to)} paid ${money(toPaid, cur)} (${toReceipts}) with no items = owed ${money(toCredit, cur)}.`;

    const lines = [fromLine, toLine];
    if (transfer.amount < fromDebt && transfer.amount < toCredit) {
      lines.push(
        transfer.from === uid
          ? `This transfer covers ${money(transfer.amount, cur)} of the ${money(fromDebt, cur)} you owe.`
          : transfer.to === uid
            ? `This transfer covers ${money(transfer.amount, cur)} of the ${money(toCredit, cur)} owed to you.`
            : `This transfer covers ${money(transfer.amount, cur)} of the remaining balance.`,
      );
    }
    return lines;
  }

  const fromLine = transfer.from === uid
    ? fromPaid > 0
      ? `Tu parte ${money(fromDue, cur)} − pagaste ${money(fromPaid, cur)} (${fromReceipts}) = te faltan ${money(fromDebt, cur)}.`
      : `Tu parte es ${money(fromDue, cur)} y no pagaste boletas.`
    : fromPaid > 0
      ? `${nameOf(transfer.from)}: su parte ${money(fromDue, cur)} − pagó ${money(fromPaid, cur)} (${fromReceipts}) = debe ${money(fromDebt, cur)}.`
      : `La parte de ${nameOf(transfer.from)} es ${money(fromDue, cur)} y no pagó boletas.`;

  const toLine = transfer.to === uid
    ? toDue > 0
      ? `Pagaste ${money(toPaid, cur)} (${toReceipts}) − tu parte ${money(toDue, cur)} = te deben ${money(toCredit, cur)}.`
      : `Pagaste ${money(toPaid, cur)} (${toReceipts}) y no tuviste consumo = te deben ${money(toCredit, cur)}.`
    : toDue > 0
      ? `${nameOf(transfer.to)} pagó ${money(toPaid, cur)} (${toReceipts}) − su parte ${money(toDue, cur)} = le deben ${money(toCredit, cur)}.`
      : `${nameOf(transfer.to)} pagó ${money(toPaid, cur)} (${toReceipts}) y no tuvo consumo = le deben ${money(toCredit, cur)}.`;

  const lines = [fromLine, toLine];
  if (transfer.amount < fromDebt && transfer.amount < toCredit) {
    lines.push(
      transfer.from === uid
        ? `Esta transferencia cubre ${money(transfer.amount, cur)} de tus ${money(fromDebt, cur)} pendientes.`
        : transfer.to === uid
          ? `Esta transferencia cubre ${money(transfer.amount, cur)} de los ${money(toCredit, cur)} que te deben.`
          : `Esta transferencia cubre ${money(transfer.amount, cur)} del saldo pendiente.`,
    );
  }
  return lines;
}
