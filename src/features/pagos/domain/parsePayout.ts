import { parseDocument, parseRut } from "./documentId";
import type { PayoutDetails } from "./payout";

type Field = keyof PayoutDetails;

const BANKS = [
  "BancoEstado", "Banco de Chile", "Banco Santander", "Banco BCI", "Scotiabank", "Banco Itaú", "Banco Falabella", "Banco Ripley",
  "Banco Security", "Banco BICE", "Banco Consorcio", "Banco Internacional", "Coopeuch", "Mercado Pago", "Tenpo", "MACH",
  "Prepago Los Héroes", "Tapp Caja Los Andes", "Copec Pay", "Global66",
];

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** «Banco Estado», «BancoEstado» y «Estado» son el mismo banco. */
const bankKey = (text: string) => plain(text).replace(/[^a-z0-9]/g, "").replace(/^banco(de)?/, "");
const KNOWN_BANKS = new Map(BANKS.map((bank) => [bankKey(bank), bank]));

const TYPES: [RegExp, string][] = [
  [/corriente/, "Cuenta corriente"], [/vista|chequera/, "Cuenta vista"], [/(cuenta|cta\.?) ?rut/, "Cuenta RUT"], [/ahorro/, "Cuenta de ahorro"],
  [/\bchecking\b/, "Checking"], [/\bsavings\b/, "Savings"],
];
const accountType = (text: string) => TYPES.find(([pattern]) => pattern.test(plain(text)))?.[1];

/** Qué dato anuncia una etiqueta. El orden importa: «Nombre del banco» es el banco y «RUT del titular», el RUT. */
const LABELS: [RegExp, Field | "ignore"][] = [
  [/^(monto|amount|mensaje|message|comentario|comment|note|asunto|subject|glosa|telefono|phone|celular|fecha|date)/, "ignore"],
  [/correo|e-?mail|\bmail\b/, "email"],
  [/tipo|account ?type|\btype\b/, "account_type"],
  [/(cuenta|cta\.?) ?rut/, "account_number"],
  [/\b(rut|run|cedula|rif|documento|dni|ci|tax ?id|id ?number|\bid\b)\b/, "document_id"],
  [/^(numero|nro|num|number|no\.?|n[°º.]?)\b|n[°º]|cuenta|\bcta\b|account ?(number|no\.?|num|#)|^account$/, "account_number"],
  [/banco|institucion|entidad|\bbank\b|institution/, "bank"],
  [/titular|nombre|beneficiario|destinatario|razon social|account ?holder|\bholder\b|\bname\b|beneficiary|recipient/, "holder_name"],
];
const labelField = (label: string) => LABELS.find(([pattern]) => pattern.test(plain(label).trim()))?.[1];

const EMAIL = /[^\s@<>:,;()]+@[^\s@<>:,;()]+\.[^\s@<>:,;().]+(?:\.[^\s@<>:,;().]+)*/;
/** Número con sus separadores; las letras de alrededor no cuentan. */
const accountNumber = (text: string) => /\d[\d\s.-]*\d/.exec(text)?.[0].replace(/\D/g, "");

/** Una línea por dato, sin viñetas, negritas ni aclaraciones entre paréntesis. */
function lines(text: string) {
  const rows = text.split(/[\n;|]/);
  return (rows.filter((row) => row.trim()).length > 1 ? rows : text.split(/,\s+/))
    .map((row) => row.replace(/[*`\u200b-\u200f\u202a-\u202e]/g, "").replace(/\([^)]*\)/g, "").replace(/^[\s•·>–-]+/, "").trim())
    .filter(Boolean);
}

/** Separa el texto con los datos de transferencia tal como lo entrega el banco, con o sin etiquetas. */
export function parsePayout(text: string): PayoutDetails {
  const found: Partial<PayoutDetails> = {};
  const numbers: string[] = [];
  const set = (field: Field, value: string | undefined) => { if (value?.trim()) found[field] ??= value.trim(); };

  function assign(field: Field, value: string) {
    if (field === "email") set(field, EMAIL.exec(value)?.[0]);
    else if (field === "document_id") set(field, parseDocument(value) ?? value);
    else if (field === "bank") set(field, KNOWN_BANKS.get(bankKey(value)) ?? value);
    else if (field === "account_type") {
      set(field, accountType(value) ?? value.replace(/\d[\d\s.-]*$/, ""));
      if (accountType(value)) set("account_number", accountNumber(value));
    } else if (field === "account_number") {
      set("account_type", accountType(value));
      set(field, accountNumber(value));
    } else set(field, value);
  }

  /** Sin etiqueta, cada dato se reconoce por su forma. */
  function guess(line: string) {
    const type = accountType(line);
    if (EMAIL.test(line)) return assign("email", line);
    if (/^\$|^clp\b/i.test(line)) return;
    if (type) return assign("account_type", line);
    const document = line.replace(/^(rut|run|c[eé]dula|rif|tax ?id|id ?number)\b[\s:.]*/i, "");
    if (document !== line || /^\d{1,3}(\.?\d{3}){2}-[\dk]$/i.test(line) || (/^[a-z]/i.test(line) && parseDocument(line))) return assign("document_id", document);
    if (/^[\d\s.-]+$/.test(line)) { numbers.push(line.replace(/\D/g, "")); return; }
    if (KNOWN_BANKS.has(bankKey(line)) || /^banco\b/i.test(line)) return assign("bank", line);
    if (/\d/.test(line)) return labelField(line) === "account_number" ? assign("account_number", line) : undefined;
    if (!/\b(datos|transferencias?|transferir|deposit\w*|hola|gracias)\b/i.test(line)) assign("holder_name", line);
  }

  let pending: Field | null = null;
  for (const line of lines(text)) {
    const [, label = "", value = ""] = /^([^:@]{1,40}):\s*(.*)$/.exec(line) ?? [];
    const field = label && labelField(label);
    if (field) {
      pending = value || field === "ignore" ? null : field;
      if (field === "account_number") set("account_type", accountType(label));
      if (value && field !== "ignore") assign(field, value);
    } else if (pending) {
      assign(pending, line);
      pending = null;
    } else guess(label ? value : line);
  }

  // Dos números sueltos: el que es un RUT válido es el RUT y el otro, la cuenta.
  if (!found.document_id && numbers.length > (found.account_number ? 0 : 1)) {
    const i = numbers.findIndex((n) => parseRut(n));
    if (i >= 0) assign("document_id", numbers.splice(i, 1)[0]);
  }
  set("account_number", numbers[0]);
  return { holder_name: "", document_id: null, bank: "", account_type: "", account_number: "", email: "", ...found };
}
