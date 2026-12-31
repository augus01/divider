import { closingAmounts, computeSplit, receiptTip, settleUp, type Member, type Receipt, type Split, type TableData, type Transfer } from "@/features/cuenta";
import { payoutExpired } from "@/features/pagos";
import { applyRoundSurcharge, computeRoundSurcharge, latestCompletedRound, type GameRound, type GameScore } from "@/features/minijuegos";
import { money } from "@/shared/format";
import { explainTransfer, explainTransfers } from "./transferDetail";

export function joinNames(list: string[]) {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`;
}

/** Lo que lleva una persona, en una frase. */
export function describeLines(lines: Split["lines"][string] = []) {
  return joinNames(lines.map((l) => (
    l.equal ? `partes iguales de ${l.name}`
      : l.units !== undefined ? `${l.units} ${l.name}`
      : l.fraction === 1 ? l.name
      : l.fraction === .5 ? `la mitad del ${l.name}`
      : `parte del ${l.name}`
  )));
}

export type RoundResults = { rounds: GameRound[]; scores: GameScore[] };

/** Lo que paga cada persona al cerrar: consumo, propina y lo que movió la última ronda terminada. */
export function amountsToPay(split: Split, members: Member[], { rounds, scores }: RoundResults) {
  const latest = latestCompletedRound(rounds, scores, members);
  const base = closingAmounts(split, members);
  const payout = latest && computeRoundSurcharge(latest.board, latest.round, split.owed, base);
  return applyRoundSurcharge(base, payout);
}

/** Todo lo que la pantalla de la mesa muestra, calculado para `uid`. */
export function tableView(data: TableData, uid: string, results: RoundResults, receiptId?: string) {
  const split = computeSplit(data.items, data.claims, data.members, data.receipts);
  const { bill, members, receipts, items, claims } = data;
  const me = members.find((m) => m.user_id === uid);
  const cur = bill.currency;
  const nameOf = (u: string) => (u === uid ? "Tú" : members.find((m) => m.user_id === u)?.name ?? "Alguien");
  const pct = split.tableTotal ? Math.min(100, (split.assigned / split.tableTotal) * 100) : 0;
  const missingItems = split.itemCount - split.ownedCount;
  const { done } = split;
  const ready = receipts.filter((r) => r.status === "open");
  const unfinished = ready.length ? receipts.filter((r) => r.status !== "open") : [];
  const hasItems = split.itemCount > 0;
  const receiptName = (r: Receipt) => r.merchant?.trim() || `Boleta ${receipts.findIndex((x) => x.id === r.id) + 1}`;
  const payerOf = (r: Receipt) => r.paid_by ?? bill.host_id;
  const payers = new Set(ready.map(payerOf));
  const detail = ready.find((r) => r.id === receiptId);
  const closed = bill.status === "closed";
  const isHost = bill.host_id === uid;
  const canEditSplit = isHost && !closed && members.length > 1;
  const tipTotal = ready.reduce((sum, r) => sum + receiptTip(r), 0);
  /** Monto final de cada persona: el guardado si la cuenta está cerrada; si no, el que se guardará al cerrarla. */
  const amounts = closed ? Object.fromEntries(members.map((m) => [m.user_id, m.amount_due ?? 0])) : amountsToPay(split, members, results);
  const finalOf = (u: string) => amounts[u] ?? 0;
  const transfers = closed || done ? settleUp(amounts, ready, bill.host_id) : [];
  const payoutsExpired = payoutExpired(bill.closed_at);
  /** Si `uid` puede dejar sus datos: mientras la salida siga abierta, cualquiera que pagó una boleta; al cerrarla, solo quien recibe. */
  const receivesMoney = !payoutsExpired && members.length > 1 && (closed ? transfers.some((t) => t.to === uid) : payers.has(uid));
  /** Recargo (positivo) o descuento (negativo) de una persona por los juegos. */
  const gameOf = (u: string) => {
    const game = finalOf(u) - (split.owed[u] ?? 0) - (split.tips[u] ?? 0);
    // Antes cada ítem, descuento y propina se redondeaba por separado: en mesas viejas esa diferencia de pesos no es un recargo.
    return closed && Math.abs(game) <= (split.lines[u]?.length ?? 0) + 2 * ready.length ? 0 : game;
  };
  const gameLabel = (u: string) => {
    const game = gameOf(u);
    return game === 0 ? null : game > 0 ? `+ recargo ${money(game, cur)}` : `− descuento ${money(-game, cur)}`;
  };
  /** Cómo se llega al monto de una persona: consumo, propina y lo que movieron los juegos. */
  const breakdownOf = (u: string) => {
    const owed = split.owed[u] ?? 0;
    const tip = split.tips[u] ?? 0;
    const game = gameLabel(u);
    if ((!owed && !game) || (!tip && !game)) return null;
    return [`Consumo ${money(owed, cur)}`, tip > 0 && `+ propina ${money(tip, cur)}`, game].filter(Boolean).join(" ");
  };

  const transferCtx = { amounts, receipts: ready, hostId: bill.host_id, uid, cur, nameOf, receiptName };
  const transferDetails = (transfer: Transfer) => explainTransfer(transfer, transferCtx);
  const transferBreakdown = (list: readonly Transfer[]) => explainTransfers(list, transferCtx);

  return {
    billId: bill.id, uid, bill, members, receipts, items, claims, split, me, cur, nameOf, pct, missingItems, done, ready, unfinished,
    hasItems, receiptName, payerOf, payers, detail, closed, isHost, canEditSplit, tipTotal, amounts, finalOf, gameLabel, breakdownOf,
    transfers, transferDetails, transferBreakdown, payoutsExpired, receivesMoney,
  };
}

/** Si la mesa se puede cerrar y, si no, qué falta. */
export function closingStatus({ done, missingItems, unfinished }: { done: boolean; missingItems: number; unfinished: readonly unknown[] }) {
  if (missingItems > 0) return { ready: false, label: `${missingItems} sin asignar` };
  if (!done) return { ready: false, label: "Falta la boleta" };
  if (unfinished.length) return { ready: false, label: unfinished.length === 1 ? "Falta terminar 1 boleta" : `Falta terminar ${unfinished.length} boletas` };
  return { ready: true, label: "Lista para cerrar" };
}
