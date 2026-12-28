/** Fracción exacta `[numerador, denominador]`, con denominador positivo. */
export type Frac = readonly [bigint, bigint];

export const ZERO: Frac = [0n, 1n];

const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));

export function frac(num: number | bigint, den: number | bigint = 1n): Frac {
  const n = BigInt(num);
  const d = BigInt(den);
  const g = gcd(n, d) || 1n;
  return d < 0n ? [-n / g, -d / g] : [n / g, d / g];
}

export const add = (a: Frac, b: Frac): Frac => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const mul = (a: Frac, b: Frac): Frac => frac(a[0] * b[0], a[1] * b[1]);

const floor = ([n, d]: Frac) => (n >= 0n ? n / d : -((-n + d - 1n) / d));
/** Compara la parte decimal de dos fracciones. */
const byRest = (a: Frac, b: Frac) => {
  const diff = (b[0] - floor(b) * b[1]) * a[1] - (a[0] - floor(a) * a[1]) * b[1];
  return diff > 0n ? 1 : diff < 0n ? -1 : 0;
};

/** Orden estable que no depende del orden de llegada ni favorece siempre a las mismas personas. */
function mix(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Redondea a pesos el monto exacto de cada persona una sola vez, sobre consumo y propina juntos.
 * Los pesos sobrantes van a quienes más les faltaba para el peso siguiente, a lo más uno por persona,
 * así que dos personas con el mismo monto exacto nunca quedan a más de $1. El consumo se redondea
 * igual, sin pasar del monto final de la persona, y la propina es la diferencia.
 */
export function roundTogether(keys: string[], owed: Frac[], tips: Frac[]) {
  const exact = owed.map((o, i) => add(o, tips[i]));
  const sum = (list: Frac[]) => floor(list.reduce(add, ZERO));
  const seed = String(sum(exact));
  const tie = keys.map((k) => mix(`${seed}:${k}`));
  const order = (list: Frac[]) => keys.map((_, i) => i)
    .sort((a, b) => byRest(list[a], list[b]) || tie[a] - tie[b] || keys[a].localeCompare(keys[b]));

  const total = exact.map(floor);
  let left = sum(exact) - total.reduce((a, b) => a + b, 0n);
  for (const i of order(exact)) {
    if (left <= 0n) break;
    total[i]++;
    left--;
  }

  const part = owed.map(floor);
  left = sum(owed) - part.reduce((a, b) => a + b, 0n);
  const owedOrder = order(owed);
  for (let pass = 0; left > 0n && pass <= keys.length; pass++) {
    for (const i of owedOrder) {
      if (left <= 0n) break;
      if (part[i] >= total[i]) continue;
      part[i]++;
      left--;
    }
  }
  return keys.map((_, i) => ({ owed: Number(part[i]), tip: Number(total[i] - part[i]) }));
}
