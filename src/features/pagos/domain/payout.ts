import { PAYOUT_DAYS } from "@/shared/retention";
import { formatRut, parseRut } from "./rut";

export type PayoutDetails = {
  holder_name: string;
  rut: string | null;
  bank: string;
  account_type: string;
  account_number: string;
  email: string;
};
export type MemberPayout = PayoutDetails & { user_id: string };
export type PayoutForm = Omit<PayoutDetails, "rut"> & { rut: string };

export const EMPTY_PAYOUT: PayoutForm = { holder_name: "", rut: "", bank: "", account_type: "", account_number: "", email: "" };

export const BANKS = [
  "BancoEstado", "Banco de Chile", "Banco Santander", "Banco BCI", "Scotiabank", "Banco Itaú", "Banco Falabella", "Banco Ripley",
  "Banco Security", "Banco BICE", "Banco Consorcio", "Banco Internacional", "Coopeuch", "Mercado Pago", "Tenpo", "MACH",
  "Prepago Los Héroes", "Tapp Caja Los Andes", "Copec Pay", "Global66",
];

export const ACCOUNT_TYPES = ["Cuenta corriente", "Cuenta vista", "Cuenta RUT", "Cuenta de ahorro"];

export type PayoutErrors = Partial<Record<keyof PayoutDetails, string>>;

/** Revisa el formulario. Sin errores, `value` queda como se guarda. */
export function checkPayout(form: PayoutForm): { value: PayoutDetails; errors: PayoutErrors } {
  const rut = parseRut(form.rut);
  const value: PayoutDetails = {
    ...form,
    holder_name: form.holder_name.trim(),
    rut,
    account_number: form.account_number.replace(/[\s.-]/g, ""),
    email: form.email.trim(),
  };
  const errors: PayoutErrors = {};
  if (!value.holder_name) errors.holder_name = "Escribe el nombre del titular.";
  if (form.rut.trim() && !rut) errors.rut = "Revisa el RUT: no es válido.";
  if (!value.bank) errors.bank = "Elige el banco.";
  if (!value.account_type) errors.account_type = "Elige el tipo de cuenta.";
  if (!/^\d{4,20}$/.test(value.account_number)) errors.account_number = "Escribe el número de cuenta, solo con números.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.email)) errors.email = "Revisa el correo.";
  return { value, errors };
}

/** Un dato por línea y sin etiquetas, como se comparten en Chile para pegarlos en la app del banco. */
export function transferText(d: PayoutDetails, amount: string) {
  const rut = d.rut?.trim();
  return [d.holder_name, ...(rut ? [formatRut(rut)] : []), d.bank, d.account_type, d.account_number, d.email, amount].join("\n");
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const payoutExpired = (closedAt: string | null | undefined, now = Date.now()) =>
  !!closedAt && Date.parse(closedAt) + PAYOUT_DAYS * DAY_MS <= now;
