function checkDigit(body: string) {
  let sum = 0;
  [...body].reverse().forEach((digit, i) => { sum += Number(digit) * (2 + (i % 6)); });
  const rest = 11 - (sum % 11);
  return rest === 11 ? "0" : rest === 10 ? "K" : String(rest);
}

const dots = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, ".");

/** RUT como se guarda («12345678-5»), o `null` si el dígito verificador no corresponde. */
export function parseRut(value: string): string | null {
  const [, body, digit] = /^0*(\d{6,8})([\dK])$/.exec(value.replace(/[\s.-]/g, "").toUpperCase()) ?? [];
  return body && checkDigit(body) === digit ? `${body}-${digit}` : null;
}

/** RUT chileno, o cédula o RIF venezolano («V-12345678», «J-12345678-9»), como se guarda; `null` si no es válido. */
export function parseDocument(value: string): string | null {
  const [, letter, body, digit] = /^([VEJGPC])[\s-]*(\d[\d.]{4,10}\d)(?:-(\d))?$/i.exec(value.trim()) ?? [];
  if (!letter) return parseRut(value);
  const digits = body.replace(/\./g, "");
  return digits.length >= 6 && digits.length <= 9 ? `${letter.toUpperCase()}-${digits}${digit ? `-${digit}` : ""}` : null;
}

/** «12.345.678-5» o «V-12.345.678». Lo que no es válido queda tal cual. */
export function formatDocument(value: string) {
  return parseDocument(value)?.replace(/\d{5,}/, dots) ?? value;
}
