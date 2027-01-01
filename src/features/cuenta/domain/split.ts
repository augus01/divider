import { largestRemainder, receiptContributions, receiptTip, settleUp, type Transfer } from "@/shared/settle";
import { add, frac, mul, roundTogether, ZERO, type Frac } from "./fairRounding";
import type { Claim, Item, Member, Receipt } from "./types";

export { largestRemainder, receiptContributions, receiptTip, settleUp, type Transfer };

/** `balance` dice cuánto lleva de más cada persona en otros redondeos: el peso sobrante va a quien lleva menos. */
export function itemShares(
  total: number,
  claims: Pick<Claim, "user_id" | "shares">[],
  balance: Record<string, number> = {},
  minShares = 1,
) {
  const sorted = [...claims].sort((a, b) => a.user_id.localeCompare(b.user_id));
  const claimedShares = sorted.reduce((sum, c) => sum + c.shares, 0);
  const denom = Math.max(Math.max(1, minShares), claimedShares);
  const remaining = Math.max(0, denom - claimedShares);
  const weights = remaining > 0 ? [...sorted.map((c) => c.shares), remaining] : sorted.map((c) => c.shares);
  const ties = remaining > 0 ? [...sorted.map((c) => balance[c.user_id] ?? 0), 0] : sorted.map((c) => balance[c.user_id] ?? 0);
  const parts = largestRemainder(total, weights, ties);
  return sorted.map((c, i) => ({ userId: c.user_id, amount: parts[i], fraction: c.shares / denom, shares: c.shares }));
}

export type Split = {
  /** Lo que debe cada persona (ítems − descuento proporcional), sin propina. */
  owed: Record<string, number>;
  /** Propina de cada persona: la de cada boleta, en proporción a lo que consumió en ella. Con `owed` suma su monto, redondeado una sola vez. */
  tips: Record<string, number>;
  /** Lo que lleva cada persona: ítems reclamados con su fracción (y unidades si `qty > 1`) y su parte de las boletas parejas. */
  lines: Record<string, { name: string; fraction: number; units?: number; equal?: true }[]>;
  byItem: Record<string, ReturnType<typeof itemShares>>;
  /** Unidades aún sin asignar de cada ítem (0 cuando el ítem está completo). */
  remainingByItem: Record<string, number>;
  tableTotal: number;
  assigned: number;
  missing: number;
  itemCount: number;
  ownedCount: number;
  /** Hay algo que cobrar y nada queda sin dueño. */
  done: boolean;
};

/** Boletas que cuentan para la salida: las listas o, si ninguna lo está, las que se están revisando. */
export function activeReceipts(receipts: Receipt[]) {
  const open = receipts.filter((r) => r.status === "open");
  return open.length ? open : receipts;
}

/** Parte de cada miembro en una boleta que se divide pareja. */
export function equalShares(total: number, members: Pick<Member, "user_id">[]) {
  return itemShares(total, members.map(({ user_id }) => ({ user_id, shares: 1 })));
}

export function computeSplit(items: Item[], claims: Claim[], members: Member[], receipts: Receipt[]): Split {
  const uids = members.map((m) => m.user_id);
  const memberIds = new Set(uids);
  const claimsByItem = new Map<string, Claim[]>();
  for (const claim of claims) {
    if (!memberIds.has(claim.user_id)) continue;
    const itemClaims = claimsByItem.get(claim.item_id);
    if (itemClaims) itemClaims.push(claim);
    else claimsByItem.set(claim.item_id, [claim]);
  }
  // Montos exactos por persona; la última posición es lo que aún no tiene dueño.
  const index = new Map(uids.map((u, i) => [u, i]));
  const exactOwed: Frac[] = [...uids.map(() => ZERO), ZERO];
  const exactTips: Frac[] = [...uids.map(() => ZERO), ZERO];
  const lines: Split["lines"] = Object.fromEntries(uids.map((u) => [u, []]));
  const byItem: Split["byItem"] = {};
  const remainingByItem: Record<string, number> = {};
  const claimed: { item: Item; claims: Claim[] }[] = [];
  let tableTotal = 0;
  let itemCount = 0;
  let ownedCount = 0;
  let equalCount = 0;

  for (const receipt of activeReceipts(receipts)) {
    if (receipt.split_mode === "equal") {
      equalCount++;
      const total = receipt.total ?? 0;
      tableTotal += total;
      const tip = Math.max(0, receiptTip(receipt));
      uids.forEach((u, i) => {
        exactOwed[i] = add(exactOwed[i], frac(total, uids.length));
        exactTips[i] = add(exactTips[i], frac(tip, uids.length));
        lines[u].push({ name: receipt.merchant?.trim() || "la boleta", fraction: 1 / uids.length, equal: true });
      });
      continue;
    }

    const sub: Frac[] = [...uids.map(() => ZERO), ZERO];
    let discount = 0;
    let itemsSum = 0;
    for (const it of items) {
      if (it.receipt_id !== receipt.id) continue;
      if (it.kind === "discount") { discount += Math.abs(it.line_total); continue; }
      itemCount++;
      itemsSum += it.line_total;
      const qty = Math.max(1, it.qty);
      const cs = claimsByItem.get(it.id);
      if (!cs) {
        remainingByItem[it.id] = qty;
        sub[uids.length] = add(sub[uids.length], frac(it.line_total));
        continue;
      }
      const totalShares = cs.reduce((total, c) => total + c.shares, 0);
      const remaining = Math.max(0, qty - totalShares);
      const denom = Math.max(qty, totalShares);
      remainingByItem[it.id] = remaining;
      if (remaining === 0) ownedCount++;
      if (remaining > 0) sub[uids.length] = add(sub[uids.length], frac(it.line_total * remaining, denom));
      claimed.push({ item: it, claims: cs });
      for (const c of cs) {
        const units = qty > 1 && totalShares <= qty ? c.shares : undefined;
        lines[c.user_id].push(units !== undefined ? { name: it.name, fraction: c.shares / denom, units } : { name: it.name, fraction: c.shares / denom });
        const i = index.get(c.user_id) ?? uids.length;
        sub[i] = add(sub[i], frac(it.line_total * c.shares, denom));
      }
    }
    const total = receipt.total ?? itemsSum - discount;
    tableTotal += total;

    // El descuento y la propina de una boleta se reparten en proporción a lo consumido en ella (lo sin dueño también carga su parte).
    if (itemsSum <= 0) continue;
    const net = Math.max(0, itemsSum - discount);
    const tip = net > 0 ? Math.max(0, receiptTip({ ...receipt, total })) : 0;
    sub.forEach((consumed, i) => {
      exactOwed[i] = add(exactOwed[i], mul(consumed, frac(net, itemsSum)));
      exactTips[i] = add(exactTips[i], mul(consumed, frac(tip, itemsSum)));
    });
  }

  const rounded = roundTogether([...uids, ""], exactOwed, exactTips);
  const owed: Record<string, number> = Object.fromEntries(uids.map((u, i) => [u, rounded[i].owed]));
  const tips: Record<string, number> = Object.fromEntries(uids.map((u, i) => [u, rounded[i].tip]));
  // El peso sobrante de cada ítem va a quien quedó redondeado hacia arriba en su monto, para que ambos coincidan.
  const balance: Record<string, number> = Object.fromEntries(uids.map((u, i) => [u, Number(exactOwed[i][0]) / Number(exactOwed[i][1]) - owed[u]]));
  for (const { item, claims: cs } of claimed) {
    const parts = itemShares(item.line_total, cs, balance, item.qty);
    byItem[item.id] = parts;
    for (const part of parts) balance[part.userId] += part.amount - item.line_total * part.fraction;
  }
  // Si aun así alguien quedó con un peso de más y otra persona con uno de menos, se lo pasa en un ítem que comparten.
  const drift = (u: string) => Math.round(balance[u]);
  for (let moved = true; moved;) {
    moved = false;
    for (const { item } of claimed) {
      const parts = byItem[item.id];
      const from = parts.find((part) => drift(part.userId) > 0 && part.amount > Math.floor(item.line_total * part.fraction + 1e-9));
      const to = parts.find((part) => drift(part.userId) < 0 && part.amount < Math.ceil(item.line_total * part.fraction - 1e-9));
      if (!from || !to) continue;
      from.amount--;
      to.amount++;
      balance[from.userId]--;
      balance[to.userId]++;
      moved = true;
    }
  }
  const assigned = uids.reduce((a, u) => a + owed[u], 0);
  return {
    owed, tips, lines, byItem, remainingByItem, tableTotal, assigned, missing: Math.max(0, tableTotal - assigned), itemCount, ownedCount,
    done: itemCount + equalCount > 0 && ownedCount === itemCount,
  };
}

/** Recargo sobre lo que suma el perdedor; se reparte parejo como descuento entre los demás. */
export function surcharge(loserTotal: number, pct: number, others: number) {
  const extra = Math.round((loserTotal * pct) / 100);
  return { extra, each: Math.floor(extra / Math.max(1, others)) };
}

/** Monto final que paga cada miembro al cerrar la salida: lo que debe + su propina. */
export function closingAmounts(split: Split, members: Member[]): Record<string, number> {
  return Object.fromEntries(members.map(({ user_id }) => [user_id, (split.owed[user_id] ?? 0) + (split.tips[user_id] ?? 0)]));
}
