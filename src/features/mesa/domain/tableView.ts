import { computeSplit, receiptTip, type Receipt, type Split, type TableData } from "@/features/cuenta";
import { money } from "@/shared/format";

export function joinNames(list: string[]) {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} y ${list[list.length - 1]}`;
}

/** Lo que lleva una persona, en una frase. */
export function describeLines(lines: Split["lines"][string] = []) {
  if (!lines.length) return "Toca lo que comiste para sumarlo a tu parte";
  return joinNames(lines.map((l) => (l.equal ? `partes iguales de ${l.name}` : l.fraction === 1 ? l.name : l.fraction === .5 ? `la mitad del ${l.name}` : `parte del ${l.name}`)));
}

/** Todo lo que la pantalla de la mesa muestra, calculado para `uid`. */
export function tableView(data: TableData, uid: string, receiptId?: string) {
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
  const detail = ready.length > 1 ? ready.find((r) => r.id === receiptId) : undefined;
  const closed = bill.status === "closed";
  const isHost = bill.host_id === uid;
  const canEditSplit = isHost && !closed && members.length > 1;
  const tipTotal = ready.reduce((sum, r) => sum + receiptTip(r), 0);
  const paidOf = (u: string) => members.find((m) => m.user_id === u)?.amount_due ?? 0;
  const finalOf = (u: string) => (closed ? paidOf(u) : (split.owed[u] ?? 0) + (split.tips[u] ?? 0));
  /** Cómo se llega al monto de una persona: consumo, propina y, al cerrar, lo que movieron los juegos. */
  const breakdownOf = (u: string) => {
    const owed = split.owed[u] ?? 0;
    const tip = split.tips[u] ?? 0;
    const game = closed ? paidOf(u) - owed - tip : 0;
    // Antes la propina se redondeaba por persona: en mesas viejas esa diferencia de pesos no es un recargo.
    const played = Math.abs(game) > ready.length;
    if (!owed || (!tip && !played)) return null;
    return [`Consumo ${money(owed, cur)}`, tip > 0 && `+ propina ${money(tip, cur)}`,
      played && (game > 0 ? `+ recargo ${money(game, cur)}` : `− descuento ${money(-game, cur)}`)].filter(Boolean).join(" ");
  };

  return {
    billId: bill.id, uid, bill, members, receipts, items, claims, split, me, cur, nameOf, pct, missingItems, done, ready, unfinished,
    hasItems, receiptName, payerOf, payers, detail, closed, isHost, canEditSplit, tipTotal, paidOf, finalOf, breakdownOf,
  };
}

/** Si la mesa se puede cerrar y, si no, qué falta. */
export function closingStatus({ done, missingItems, unfinished }: { done: boolean; missingItems: number; unfinished: readonly unknown[] }) {
  if (missingItems > 0) return { ready: false, label: missingItems === 1 ? "Falta 1 ítem" : `Faltan ${missingItems} ítems` };
  if (!done) return { ready: false, label: "Falta la boleta" };
  if (unfinished.length) return { ready: false, label: unfinished.length === 1 ? "Falta terminar 1 boleta" : `Falta terminar ${unfinished.length} boletas` };
  return { ready: true, label: "Lista para cerrar" };
}
