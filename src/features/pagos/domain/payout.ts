import { formatDocument, parseDocument } from "./documentId";

export type PayoutDetails = {
  holder_name: string;
  /** RUT, o cédula o RIF. */
  document_id: string;
  bank: string;
  account_type: string;
  account_number: string;
  /** Vacío si no viene: sirve solo para el comprobante. */
  email: string;
};
export type MemberPayout = PayoutDetails & { user_id: string };

export const FIELDS: { field: keyof PayoutDetails; label: string; missing: string }[] = [
  { field: "holder_name", label: "Titular", missing: "el nombre del titular" },
  { field: "document_id", label: "RUT", missing: "un RUT válido" },
  { field: "bank", label: "Banco", missing: "el banco" },
  { field: "account_type", label: "Tipo de cuenta", missing: "el tipo de cuenta" },
  { field: "account_number", label: "Número de cuenta", missing: "el número de cuenta" },
  { field: "email", label: "Correo", missing: "" },
];

const VALID: Record<keyof PayoutDetails, (value: string) => boolean> = {
  holder_name: (v) => v.length > 0 && v.length <= 80,
  document_id: (v) => parseDocument(v) === v,
  bank: (v) => v.length > 0 && v.length <= 60,
  account_type: (v) => v.length > 0 && v.length <= 40,
  account_number: (v) => /^\d{4,20}$/.test(v),
  email: (v) => v === "" || (v.length <= 120 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)),
};

/** Los datos que faltan o no son válidos, en el orden en que se muestran. */
export const missingFields = (details: PayoutDetails) => FIELDS.filter(({ field }) => !VALID[field](details[field]));

const shown = (d: PayoutDetails, field: keyof PayoutDetails) => (field === "document_id" ? formatDocument(d[field]) : d[field]);

/** Los datos leídos, con su nombre, para revisarlos antes de guardar. */
export const describePayout = (d: PayoutDetails) =>
  FIELDS.flatMap(({ field, label }) => (d[field]
    ? [{ field, label: field === "document_id" && /^[A-Z]/.test(d[field]) ? "Cédula o RIF" : label, value: shown(d, field) }]
    : []));

/** Los datos guardados, otra vez como un texto que se puede editar. */
export const payoutText = (d: PayoutDetails) => describePayout(d).map(({ label, value }) => `${label}: ${value}`).join("\n");

/** Un dato por línea y sin etiquetas, como se comparten en Chile para pegarlos en la app del banco. */
export const transferText = (d: PayoutDetails, amount: string) =>
  [...describePayout(d).map(({ value }) => value), amount].join("\n");

const DAY_MS = 24 * 60 * 60 * 1000;

/** Los datos bancarios se borran un día después de cerrar la salida. */
export const payoutExpired = (closedAt: string | null | undefined, now = Date.now()) =>
  !!closedAt && Date.parse(closedAt) + DAY_MS <= now;
