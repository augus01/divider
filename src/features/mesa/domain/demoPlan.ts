import { activeReceipts, settleUp, type TableData } from "@/features/cuenta";
import type { Payment } from "@/features/pagos";

export type DemoMemberKey = "cata" | "benja" | "sofi";

export const DEMO_FRIENDS: readonly { key: DemoMemberKey; userId: string; name: string }[] = [
  { key: "cata", userId: "demo:cata", name: "Cata" },
  { key: "benja", userId: "demo:benja", name: "Benja" },
  { key: "sofi", userId: "demo:sofi", name: "Sofi" },
] as const;

const SIMULATED_IDS = new Set(DEMO_FRIENDS.map((f) => f.userId));

export type DemoAction =
  | { kind: "join"; memberKey: DemoMemberKey }
  | { kind: "claim"; memberKey: DemoMemberKey; itemId: string }
  | { kind: "pay" };

/** Decide el próximo paso determinista en una salida demo: sumar amigos, reclamar ítems y marcar pago al cerrar. */
export function nextDemoAction(
  data: TableData,
  payments: readonly Payment[] = [],
  options: { allowClaims?: boolean } = {},
): DemoAction | null {
  const { allowClaims = true } = options;
  if (!data.bill.is_demo) return null;

  if (data.bill.status === "open") {
    const memberIds = new Set(data.members.map((m) => m.user_id));
    for (const friend of DEMO_FRIENDS) {
      if (!memberIds.has(friend.userId)) return { kind: "join", memberKey: friend.key };
    }
    if (!allowClaims) return null;

    const itemReceipts = new Set(
      data.receipts.filter((r) => r.status === "open" && r.split_mode === "items").map((r) => r.id),
    );
    if (!itemReceipts.size) return null;

    const items = data.items.filter((i) => i.kind === "item" && itemReceipts.has(i.receipt_id));
    if (!items.length) return null;

    const takenByItem = new Map<string, number>();
    const claimedByUser = new Map<string, Set<string>>();
    for (const c of data.claims) {
      takenByItem.set(c.item_id, (takenByItem.get(c.item_id) ?? 0) + c.shares);
      const set = claimedByUser.get(c.user_id) ?? new Set<string>();
      set.add(c.item_id);
      claimedByUser.set(c.user_id, set);
    }

    const remainingUnits = items.reduce(
      (sum, item) => sum + Math.max(0, Math.max(1, item.qty) - (takenByItem.get(item.id) ?? 0)),
      0,
    );
    // Siempre queda al menos una unidad libre para que quien prueba pueda elegir la suya.
    if (remainingUnits <= 1) return null;

    for (const friend of DEMO_FRIENDS) {
      const owned = claimedByUser.get(friend.userId);
      if (owned && owned.size > 0) continue;
      const available = items.filter((item) => {
        const taken = takenByItem.get(item.id) ?? 0;
        return taken < Math.max(1, item.qty) && !owned?.has(item.id);
      });
      if (!available.length) return null;
      const untouched = available.find((item) => (takenByItem.get(item.id) ?? 0) === 0);
      const target = untouched ?? available[0];
      return { kind: "claim", memberKey: friend.key, itemId: target.id };
    }
    return null;
  }

  if (data.bill.status === "closed") {
    const alreadyPaid = payments.some((p) => SIMULATED_IDS.has(p.from_user));
    if (alreadyPaid) return null;
    const amounts = Object.fromEntries(data.members.map((m) => [m.user_id, m.amount_due ?? 0]));
    const ready = activeReceipts(data.receipts);
    const transfers = settleUp(amounts, ready, data.bill.host_id);
    const hasSimulatedDebtor = transfers.some((t) => SIMULATED_IDS.has(t.from));
    return hasSimulatedDebtor ? { kind: "pay" } : null;
  }

  return null;
}
