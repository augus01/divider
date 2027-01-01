import type { Transfer } from "@/features/cuenta";
import type { Locale } from "@/shared/locale";

export type Payment = { from_user: string; to_user: string };

export const isPaid = (payments: Payment[], { from, to }: Pick<Transfer, "from" | "to">) =>
  payments.some((p) => p.from_user === from && p.to_user === to);

/** Las transferencias que ve `uid`: las que debe y las que le deben, no las de otras personas entre sí. */
export const ownTransfers = <T extends Pick<Transfer, "from" | "to">>(transfers: T[], uid: string) =>
  transfers.filter((t) => t.from === uid || t.to === uid);

/** Quiénes le transfieren a `uid` y quiénes de ellos todavía no marcan su pago. */
export function incoming(transfers: Transfer[], payments: Payment[], uid: string) {
  const mine = transfers.filter((t) => t.to === uid);
  return { total: mine.length, pending: mine.filter((t) => !isPaid(payments, t)).map((t) => t.from) };
}

/** Las dos partes de la frase de una transferencia; el monto va entre ellas. */
export function transferSentence(
  { from, to }: Pick<Transfer, "from" | "to">,
  uid: string,
  nameOf: (u: string) => string,
  paid: boolean,
  locale: Locale = "es",
): [string, string] {
  if (locale === "en") {
    if (from === uid) return [paid ? "You paid" : "You owe", `to ${nameOf(to)}`];
    if (to === uid) return [`${nameOf(from)} ${paid ? "paid" : "owes"} you`, ""];
    return [`${nameOf(from)} ${paid ? "paid" : "owes"}`, `to ${nameOf(to)}`];
  }
  if (from === uid) return [paid ? "Le pagaste" : "Debes transferir", `a ${nameOf(to)}`];
  if (to === uid) return [`${nameOf(from)} te ${paid ? "pagó" : "debe transferir"}`, ""];
  return [`${nameOf(from)} le ${paid ? "pagó" : "debe transferir"}`, `a ${nameOf(to)}`];
}
