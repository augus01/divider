import { settleUp, type Bill, type Receipt } from "@/features/cuenta";
import { money } from "@/shared/format";
import type { Locale } from "@/shared/locale";

export type Group = {
  id: string;
  code: string;
  name: string;
  created_by: string;
  created_at: string;
  last_activity_at: string;
};

export type GroupMember = {
  user_id: string;
  name: string;
  joined_at: string;
};

export type GroupSummaryItem = Group & {
  people: number;
};

export type GroupBillRow = {
  id: string;
  code: string;
  host_id: string;
  status: Bill["status"];
  merchant: string | null;
  currency: string;
  total: number | null;
  created_at: string;
  closed_at: string | null;
  people: number;
  is_member: boolean;
};

export type GroupLedgerBill = {
  id: string;
  host_id: string;
  currency: string;
  closed_at: string | null;
  members: { user_id: string; name: string; amount_due: number | null }[];
  receipts: {
    id: string;
    status: Receipt["status"];
    total: number | null;
    tip_pct: number;
    tip_amount: number | null;
    paid_by: string | null;
  }[];
  payments: { from_user: string; to_user: string }[];
};

export type GroupLedger = {
  group: Group;
  members: GroupMember[];
  bills: GroupBillRow[];
  closed: GroupLedgerBill[];
};

export type PairBalance = {
  from: string;
  to: string;
  amount: number;
  currency: string;
};

export type PersonalBalanceLine = {
  otherId: string;
  otherName: string;
  amount: number;
  currency: string;
  direction: "owed_to_me" | "i_owe";
  sentence: string;
};

/**
 * Calcula el saldo acumulado neto entre pares de integrantes a través de todas las salidas cerradas
 * del grupo, descontando los pagos que ya fueron marcados como «Ya pagué».
 */
export function computeGroupBalances(closedBills: readonly GroupLedgerBill[]): PairBalance[] {
  const netByKey = new Map<string, { a: string; b: string; currency: string; net: number }>();

  for (const bill of closedBills) {
    const amounts: Record<string, number> = Object.fromEntries(
      bill.members.map((m) => [m.user_id, Math.max(0, m.amount_due ?? 0)]),
    );
    const receipts: Receipt[] = bill.receipts.map((r) => ({
      ...r,
      bill_id: bill.id,
      split_mode: "items",
      merchant: null,
      parse_ok: true,
    }));
    if (receipts.length === 0) continue;

    const paid = new Set(bill.payments.map((p) => `${p.from_user}\0${p.to_user}`));
    const transfers = settleUp(amounts, receipts, bill.host_id);
    for (const t of transfers) {
      if (t.amount <= 0 || paid.has(`${t.from}\0${t.to}`)) continue;
      const [a, b] = t.from < t.to ? [t.from, t.to] : [t.to, t.from];
      const delta = t.from === a ? t.amount : -t.amount;
      const key = `${bill.currency}\0${a}\0${b}`;
      const existing = netByKey.get(key);
      if (existing) existing.net += delta;
      else netByKey.set(key, { a, b, currency: bill.currency, net: delta });
    }
  }

  const result: PairBalance[] = [];
  for (const { a, b, currency, net } of netByKey.values()) {
    if (net === 0) continue;
    result.push({
      from: net > 0 ? a : b,
      to: net > 0 ? b : a,
      amount: Math.abs(net),
      currency,
    });
  }
  return result.sort((x, y) => y.amount - x.amount || x.from.localeCompare(y.from) || x.to.localeCompare(y.to));
}

export function personalGroupBalances(
  balances: readonly PairBalance[],
  uid: string,
  nameOf: (userId: string) => string,
  locale: Locale = "es",
): PersonalBalanceLine[] {
  return balances
    .filter((b) => b.from === uid || b.to === uid)
    .map((b) => {
      const owedToMe = b.to === uid;
      const otherId = owedToMe ? b.from : b.to;
      const otherName = nameOf(otherId);
      const formatted = money(b.amount, b.currency);
      return {
        otherId,
        otherName,
        amount: b.amount,
        currency: b.currency,
        direction: owedToMe ? "owed_to_me" : "i_owe",
        sentence: locale === "en"
          ? (owedToMe ? `${otherName} owes you ${formatted} in total` : `You owe ${otherName} ${formatted} in total`)
          : (owedToMe ? `${otherName} te debe ${formatted} en total` : `Le debes ${formatted} a ${otherName} en total`),
      };
    });
}
