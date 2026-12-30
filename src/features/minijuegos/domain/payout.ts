import { largestRemainder, surcharge } from "@/features/cuenta";
import { coinWon, GAMES, type GameRound, type LeaderboardEntry, type RoundLeaderboard } from "./games";

export type RoundSurcharge = {
  extra: number;
  each: number;
  losers: (LeaderboardEntry & { extra: number })[];
  others: (LeaderboardEntry & { discount: number })[];
};

/** Reparte `extra` en partes iguales entre `others`, sin superar `capacities[i]` para nadie. */
function distributeDiscount(
  extra: number,
  others: (LeaderboardEntry & { discount: number })[],
  capacities: number[],
) {
  let remaining = extra;
  let recipients = others.map((_, i) => i);
  while (recipients.length > 0) {
    const share = Math.floor(remaining / recipients.length);
    const funded = recipients.filter((i) => capacities[i] <= share);
    if (!funded.length) {
      const remainder = remaining % recipients.length;
      recipients.forEach((i, j) => { others[i].discount = share + Number(j < remainder); });
      break;
    }
    for (const i of funded) {
      others[i].discount = capacities[i];
      remaining -= capacities[i];
    }
    recipients = recipients.filter((i) => capacities[i] > share);
  }
}

/** Quien gana queda en $0 (descuento = su total) y el resto absorbe ese monto en partes iguales. */
function freePassPayout(winner: LeaderboardEntry, payers: LeaderboardEntry[], totals: Record<string, number>): RoundSurcharge {
  const discount = Math.max(0, totals[winner.uid] ?? 0);
  const shares = largestRemainder(discount, payers.map(() => 1));
  const losers = payers.map((p, i) => ({ ...p, extra: shares[i] }));
  const others = [{ ...winner, discount }];
  return { extra: discount, each: Math.floor(discount / payers.length), losers, others };
}

/** Quien pierde paga un monto extra (topado al saldo absorbible de los demás) que se descuenta parejo. */
function surchargePayout(
  losers: (LeaderboardEntry & { extra: number })[],
  othersBase: LeaderboardEntry[],
  capacities: number[],
  requested: number,
  splitEvenly = false,
): RoundSurcharge {
  const others = othersBase.map((d) => ({ ...d, discount: 0 }));
  const extra = Math.min(requested, capacities.reduce((total, amount) => total + amount, 0));
  if (splitEvenly) {
    const charges = largestRemainder(extra, losers.map(() => 1));
    losers.forEach((p, i) => { p.extra = charges[i]; });
  } else if (extra < requested) {
    const charges = largestRemainder(extra, losers.map((p) => p.extra));
    losers.forEach((p, i) => { p.extra = charges[i]; });
  }
  distributeDiscount(extra, others, capacities);
  return { extra, each: Math.floor(extra / others.length), losers, others };
}

/**
 * Calcula el ajuste de cuenta para una ronda terminada:
 * - Recargo porcentual (`recargo`): porcentaje sobre `owed` del último (cada empatado paga su porcentaje).
 * - Recargo fijo (`monto`): monto fijo dividido en partes iguales entre quienes empaten en último lugar.
 * - Ruleta (`ruleta`): el ganador queda en $0 (consumo + propina) y el resto se reparte su parte en partes iguales.
 * - Cara o sello (`moneda`): si el retador acierta queda en $0; si falla paga doble (topado a lo absorbible por los demás).
 */
export function computeRoundSurcharge(
  board: RoundLeaderboard,
  round: GameRound,
  owed: Record<string, number>,
  totals: Record<string, number> = owed,
): RoundSurcharge | null {
  if (!board.allDone) return null;

  if (round.game === "ruleta") {
    const winner = board.done.find((d) => d.uid === round.target_user_id);
    const payers = board.done.filter((d) => d.uid !== round.target_user_id);
    if (!winner || !payers.length) return null;
    return freePassPayout(winner, payers, totals);
  }

  if (round.game === "moneda") {
    const won = coinWon(round);
    const challenger = board.done.find((d) => d.uid === round.target_user_id);
    const others = board.done.filter((d) => d.uid !== round.target_user_id);
    if (won == null || !challenger || !others.length) return null;
    if (won) return freePassPayout(challenger, others, totals);
    const requested = Math.max(0, totals[challenger.uid] ?? 0);
    const capacities = others.map((p) => Math.max(0, totals[p.uid] ?? 0));
    return surchargePayout([{ ...challenger, extra: requested }], others, capacities, requested);
  }

  if (!GAMES[round.game].ranked || board.tiedLast.length === 0) return null;
  if (round.castigo_kind !== "recargo" && round.castigo_kind !== "monto") return null;

  const loserIds = new Set(board.tiedLast.map((l) => l.uid));
  const others = board.done.filter((d) => !loserIds.has(d.uid));
  if (!others.length) return null;

  if (round.castigo_kind === "monto") {
    const fixed = Math.max(0, Math.trunc(round.castigo_amount ?? 0));
    if (fixed <= 0) return null;
    const capacities = others.map((p) => Math.max(0, totals[p.uid] ?? 0));
    const losers = board.tiedLast.map((p) => ({ ...p, extra: 0 }));
    return surchargePayout(losers, others, capacities, fixed, true);
  }

  const losers = board.tiedLast.map((p) => ({ ...p, extra: surcharge(owed[p.uid] ?? 0, round.castigo_pct, 1).extra }));
  const capacities = others.map((p) => Math.max(0, owed[p.uid] ?? 0));
  const requested = losers.reduce((total, payer) => total + payer.extra, 0);
  return surchargePayout(losers, others, capacities, requested);
}

export function applyRoundSurcharge(amounts: Record<string, number>, payout: RoundSurcharge | null) {
  if (!payout) return amounts;
  const adjusted = { ...amounts };
  for (const { uid, extra } of payout.losers) adjusted[uid] += extra;
  for (const { uid, discount } of payout.others) adjusted[uid] -= discount;
  return adjusted;
}
