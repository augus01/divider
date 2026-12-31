/** Reparto de aportes por boleta y cálculo de transferencias netas (compartido entre SPA y servidor). */

export type SettleReceipt = {
  total: number | null;
  tip_pct: number;
  tip_amount?: number | null;
  paid_by?: string | null;
};

export type Transfer = { from: string; to: string; amount: number };

/** Reparte `total` (entero) según `weights` con el método del mayor resto. Entre restos iguales va primero quien tenga menor `tie`. */
export function largestRemainder(total: number, weights: number[], tie: number[] = []): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const)
    .sort((a, b) => (Math.abs(b[0] - a[0]) > 1e-9 ? b[0] - a[0] : (tie[a[1]] ?? 0) - (tie[b[1]] ?? 0)));
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k][1]]++;
  return out;
}

/** Propina de una boleta: monto exacto si existe, o porcentaje redondeado a entero. */
export const receiptTip = (receipt: Pick<SettleReceipt, "total" | "tip_pct" | "tip_amount">) =>
  receipt.tip_amount != null ? Math.max(0, receipt.tip_amount) : Math.round(((receipt.total ?? 0) * receipt.tip_pct) / 100);

/** Cuánto aporta cada boleta al total (propina incluida), redondeado al peso para cuadrar con `amounts`. */
export function receiptContributions(amounts: Record<string, number>, receipts: SettleReceipt[]): number[] {
  const total = Object.values(amounts).reduce((a, b) => a + b, 0);
  return largestRemainder(total, receipts.map((r) => (r.total ?? 0) + receiptTip(r)));
}

/**
 * Quién le transfiere a quién para que cada uno termine pagando su monto final.
 * Cada pagador puso su parte del total (propina incluida) en proporción a sus boletas.
 */
export function settleUp(amounts: Record<string, number>, receipts: SettleReceipt[], hostId: string): Transfer[] {
  const paid = receiptContributions(amounts, receipts);
  const net: Record<string, number> = Object.fromEntries(Object.entries(amounts).map(([u, amount]) => [u, -amount]));
  receipts.forEach((r, i) => {
    const payer = r.paid_by ?? hostId;
    net[payer] = (net[payer] ?? 0) + paid[i];
  });

  const byAmount = (a: [string, number], b: [string, number]) => b[1] - a[1] || Number(a[0] > b[0]) - Number(a[0] < b[0]);
  const creditors = Object.entries(net).filter(([, n]) => n > 0).sort(byAmount);
  const debtors = Object.entries(net).filter(([, n]) => n < 0).map(([u, n]): [string, number] => [u, -n]).sort(byAmount);
  const transfers: Transfer[] = [];
  for (let c = 0, d = 0; c < creditors.length && d < debtors.length;) {
    const amount = Math.min(creditors[c][1], debtors[d][1]);
    transfers.push({ from: debtors[d][0], to: creditors[c][0], amount });
    if ((creditors[c][1] -= amount) === 0) c++;
    if ((debtors[d][1] -= amount) === 0) d++;
  }
  return transfers;
}
