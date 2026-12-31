import type { Locale } from "@/shared/locale";
import { PAYOUT_DAYS } from "@/shared/retention";
import { PAGOS_COPY } from "./copy";
import { formatDocument, parseDocument } from "./documentId";

export type PayoutDetails = {
  holder_name: string;
  /** RUT, cédula o RIF, si viene en el texto. */
  document_id: string | null;
  bank: string;
  account_type: string;
  account_number: string;
  /** Vacío si no viene: sirve solo para el comprobante. */
  email: string;
};
export type MemberPayout = PayoutDetails & { user_id: string };

const FIELD_ORDER: (keyof PayoutDetails)[] = [
  "holder_name", "document_id", "bank", "account_type", "account_number", "email",
];

export const FIELDS: { field: keyof PayoutDetails; label: string; missing: string }[] =
  FIELD_ORDER.map((field) => ({ field, ...PAGOS_COPY.es.fields[field] }));

const VALID: Record<keyof PayoutDetails, (value: string) => boolean> = {
  holder_name: (v) => v.length > 0 && v.length <= 80,
  document_id: (v) => v === "" || parseDocument(v) === v,
  bank: (v) => v.length > 0 && v.length <= 60,
  account_type: (v) => v.length > 0 && v.length <= 40,
  account_number: (v) => /^\d{4,20}$/.test(v),
  email: (v) => v === "" || (v.length <= 120 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)),
};

/** Los datos que faltan o no son válidos, en el orden en que se muestran. */
export const missingFields = (details: PayoutDetails, locale: Locale = "es") =>
  FIELD_ORDER
    .filter((field) => !VALID[field](details[field] ?? ""))
    .map((field) => ({ field, ...PAGOS_COPY[locale].fields[field] }));

/** Los datos leídos, con su nombre, para revisarlos antes de guardar. */
export const describePayout = (d: PayoutDetails, locale: Locale = "es") => {
  const copy = PAGOS_COPY[locale];
  return FIELD_ORDER.flatMap((field) => {
    const value = d[field];
    if (!value) return [];
    const document = field === "document_id";
    return [{
      field,
      label: document && /^[A-Z]/.test(value) ? copy.docAltLabel : copy.fields[field].label,
      value: document ? formatDocument(value) : value,
    }];
  });
};

/** Los datos guardados, otra vez como un texto que se puede editar. */
export const payoutText = (d: PayoutDetails, locale: Locale = "es") =>
  describePayout(d, locale).map(({ label, value }) => `${label}: ${value}`).join("\n");

/** Un dato por línea y sin etiquetas, como se comparten en Chile para pegarlos en la app del banco. */
export const transferText = (d: PayoutDetails) => describePayout(d).map(({ value }) => value).join("\n");

const DAY_MS = 24 * 60 * 60 * 1000;

export const payoutExpired = (closedAt: string | null | undefined, now = Date.now()) =>
  !!closedAt && Date.parse(closedAt) + PAYOUT_DAYS * DAY_MS <= now;
