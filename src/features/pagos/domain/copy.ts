import type { Locale } from "@/shared/locale";
type PayoutField = "holder_name" | "document_id" | "bank" | "account_type" | "account_number" | "email";

export type PagosCopy = {
  cardAria: string;
  cardTitleMine: string;
  cardTitleMissing: string;
  endsIn: (bank: string, last4: string) => string;
  closedMissingHint: string;
  editBtn: string;
  addBtn: string;
  sheetTitle: string;
  pasteLabel: string;
  placeholder: string;
  optionalDocHint: string;
  parsedAria: string;
  fixAria: string;
  checkEmail: string;
  saveBtn: string;
  noDetailsYet: (name: string) => string;
  copyBtn: string;
  shareBtn: string;
  undoBtn: string;
  paidBtn: string;
  loadError: string;
  saveError: string;
  markPaidError: string;
  docAltLabel: string;
  fields: Record<PayoutField, { label: string; missing: string }>;
};

export const PAGOS_COPY: Record<Locale, PagosCopy> = {
  es: {
    cardAria: "Tus datos de transferencia",
    cardTitleMine: "Tus datos de transferencia",
    cardTitleMissing: "Agrega tus datos para que te transfieran",
    endsIn: (bank, last4) => `${bank} · termina en ${last4}`,
    closedMissingHint: "Todavía falta que te paguen. Ingresa tus datos de transferencia para que puedan pagarte.",
    editBtn: "Editar",
    addBtn: "Agregar datos",
    sheetTitle: "Tus datos de transferencia",
    pasteLabel: "Pega aquí el texto completo que te da tu banco",
    placeholder: "Nombre: Pedro Soto\nRUT: 12.345.678-5\nBanco: Banco de Chile\nTipo de cuenta: Corriente\nNúmero de cuenta: 1234567\nCorreo: pedro@correo.cl",
    optionalDocHint: "El RUT, la cédula o el RIF son opcionales.",
    parsedAria: "Datos leídos",
    fixAria: "Datos por corregir",
    checkEmail: "Revisa el correo.",
    saveBtn: "Guardar datos",
    noDetailsYet: (name) => `${name} todavía no agrega sus datos.`,
    copyBtn: "Copiar",
    shareBtn: "Compartir",
    undoBtn: "Deshacer",
    paidBtn: "Ya pagué",
    loadError: "No pudimos cargar los pagos. Intenta de nuevo.",
    saveError: "No pudimos guardar tus datos. Intenta de nuevo.",
    markPaidError: "No pudimos guardar el pago. Intenta de nuevo.",
    docAltLabel: "Cédula o RIF",
    fields: {
      holder_name: { label: "Titular", missing: "Falta el nombre del titular. Agrégalo al texto." },
      document_id: { label: "RUT", missing: "Revisa el RUT, la cédula o el RIF. Puedes quitarlo del texto." },
      bank: { label: "Banco", missing: "Falta el banco. Agrégalo al texto." },
      account_type: { label: "Tipo de cuenta", missing: "Falta el tipo de cuenta. Agrégalo al texto." },
      account_number: { label: "Número de cuenta", missing: "Falta el número de cuenta. Agrégalo al texto." },
      email: { label: "Correo", missing: "" },
    },
  },
  en: {
    cardAria: "Your bank transfer details",
    cardTitleMine: "Your bank transfer details",
    cardTitleMissing: "Add your details so others can pay you",
    endsIn: (bank, last4) => `${bank} · ending in ${last4}`,
    closedMissingHint: "Some people still owe you. Add your transfer details so they can pay you.",
    editBtn: "Edit",
    addBtn: "Add details",
    sheetTitle: "Your bank transfer details",
    pasteLabel: "Paste the full transfer text from your bank",
    placeholder: "Name: Alex Rivera\nID: 12.345.678-5\nBank: Banco de Chile\nAccount type: Checking\nAccount number: 1234567\nEmail: alex@example.com",
    optionalDocHint: "Tax ID or national ID is optional.",
    parsedAria: "Detected details",
    fixAria: "Details to fix",
    checkEmail: "Check the email address.",
    saveBtn: "Save details",
    noDetailsYet: (name) => `${name} has not added transfer details yet.`,
    copyBtn: "Copy",
    shareBtn: "Share",
    undoBtn: "Undo",
    paidBtn: "I paid",
    loadError: "We could not load payments. Please try again.",
    saveError: "We could not save your details. Please try again.",
    markPaidError: "We could not save the payment. Please try again.",
    docAltLabel: "ID number",
    fields: {
      holder_name: { label: "Account holder", missing: "Account holder name is missing. Add it to the text." },
      document_id: { label: "Tax ID", missing: "Check the ID number format, or remove it from the text." },
      bank: { label: "Bank", missing: "Bank name is missing. Add it to the text." },
      account_type: { label: "Account type", missing: "Account type is missing. Add it to the text." },
      account_number: { label: "Account number", missing: "Account number is missing. Add it to the text." },
      email: { label: "Email", missing: "" },
    },
  },
};
