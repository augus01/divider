const strip = (value: string) => value.replace(/[^0-9kK]/g, "").toUpperCase();

function checkDigit(body: string) {
  let sum = 0;
  [...body].reverse().forEach((digit, i) => { sum += Number(digit) * (2 + (i % 6)); });
  const rest = 11 - (sum % 11);
  return rest === 11 ? "0" : rest === 10 ? "K" : String(rest);
}

/** RUT como se guarda («12345678-5»), o `null` si el dígito verificador no corresponde. */
export function parseRut(value: string): string | null {
  const [, body, digit] = /^0*(\d{6,8})([\dK])$/.exec(strip(value)) ?? [];
  return body && checkDigit(body) === digit ? `${body}-${digit}` : null;
}

/** «12.345.678-5». Lo que no es un RUT válido queda tal cual. */
export function formatRut(value: string) {
  const rut = parseRut(value);
  if (!rut) return value;
  const [body, digit] = rut.split("-");
  return `${body.replace(/\B(?=(\d{3})+$)/g, ".")}-${digit}`;
}
