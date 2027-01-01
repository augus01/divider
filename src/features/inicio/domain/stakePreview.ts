import { largestRemainder } from "@/shared/settle";

/** Ejemplo fijo de la landing: tres personas que deben lo mismo. */
export const STAKE_BASE = 10_000;
export const STAKE_PEOPLE = 3;

export const STAKE_PCTS = [5, 10, 15, 20] as const;
export const STAKE_AMOUNTS = [1_000, 2_000, 5_000, 10_000] as const;

export type StakePreview = {
  extra: number;
  lastPays: number;
  othersPay: number[];
  total: number;
};

/**
 * Reparte un castigo de ejemplo entre la última persona y las demás, con el mismo
 * criterio que la salida: el último paga el extra y el resto lo recibe como descuento.
 */
export function stakePreview(kind: "recargo" | "monto", value: number): StakePreview {
  const others = STAKE_PEOPLE - 1;
  const requested = kind === "recargo"
    ? Math.round((STAKE_BASE * Math.max(0, value)) / 100)
    : Math.max(0, Math.trunc(value));
  const extra = Math.min(requested, STAKE_BASE * others);
  const discounts = largestRemainder(extra, Array.from({ length: others }, () => 1));
  const othersPay = discounts.map((discount) => STAKE_BASE - discount);
  const lastPays = STAKE_BASE + extra;
  return { extra, lastPays, othersPay, total: lastPays + othersPay.reduce((sum, pay) => sum + pay, 0) };
}
