import { describe, expect, it } from "vitest";
import { PAYOUT_DAYS } from "@/shared/retention";
import { formatDocument, parseDocument, parseRut } from "./documentId";
import { incoming, isPaid, ownTransfers, transferSentence } from "./payments";
import { payoutExpired, transferText } from "./payout";

describe("RUT", () => {
  it("acepta el RUT con o sin puntos y guion, y lo guarda siempre igual", () => {
    for (const value of ["12.345.678-5", "123456785", "12345678-5", "012.345.678-5"]) expect(parseRut(value)).toBe("12345678-5");
  });

  it("reconoce los dígitos verificadores K y 0", () => {
    expect(parseRut("20.347.878-k")).toBe("20347878-K");
    expect(parseRut("10.000.004-0")).toBe("10000004-0");
  });

  it("rechaza un dígito verificador equivocado o un RUT incompleto", () => {
    for (const value of ["12.345.678-9", "12.345", "", "K"]) expect(parseRut(value)).toBeNull();
  });

  it("agrega puntos solo cuando es válido", () => {
    expect(formatDocument("123456785")).toBe("12.345.678-5");
    expect(formatDocument("1234")).toBe("1234");
  });

  it("acepta cédula y RIF", () => {
    expect(parseDocument("V-12.345.678")).toBe("V-12345678");
    expect(parseDocument("j 12345678-9")).toBe("J-12345678-9");
    expect(formatDocument("V-12345678")).toBe("V-12.345.678");
    expect(parseDocument("X-12345678")).toBeNull();
  });
});

describe("datos de transferencia", () => {
  it("copia un dato por línea, sin el monto y sin correo si no hay", () => {
    const details = {
      holder_name: "Pedro Soto", document_id: "12345678-5", bank: "Banco de Chile",
      account_type: "Cuenta corriente", account_number: "001234567", email: "pedro@correo.cl",
    };
    const text = "Pedro Soto\n12.345.678-5\nBanco de Chile\nCuenta corriente\n001234567";
    expect(transferText(details)).toBe(`${text}\npedro@correo.cl`);
    expect(transferText({ ...details, email: "" })).toBe(text);
    expect(transferText({ ...details, document_id: null })).toBe(
      "Pedro Soto\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl",
    );
  });

  it("vence al cumplirse el plazo de conservación", () => {
    const closed = "2026-12-29T20:00:00Z";
    const expires = Date.parse(closed) + PAYOUT_DAYS * 86_400_000;
    expect(payoutExpired(closed, expires - 1)).toBe(false);
    expect(payoutExpired(closed, expires)).toBe(true);
    expect(payoutExpired(null)).toBe(false);
  });
});

describe("pagos marcados", () => {
  const transfers = [{ from: "ana", to: "pedro", amount: 12400 }, { from: "luis", to: "pedro", amount: 500 }, { from: "ana", to: "sol", amount: 1 }];
  const payments = [{ from_user: "ana", to_user: "pedro" }];
  const nameOf = (u: string) => u.charAt(0).toUpperCase() + u.slice(1);

  it("dice quién falta por pagarle a cada uno", () => {
    expect(incoming(transfers, payments, "pedro")).toEqual({ total: 2, pending: ["luis"] });
    expect(incoming(transfers, payments, "sol")).toEqual({ total: 1, pending: ["ana"] });
    expect(incoming(transfers, payments, "ana")).toEqual({ total: 0, pending: [] });
  });

  it("muestra a cada persona solo las transferencias en que participa", () => {
    expect(ownTransfers(transfers, "pedro")).toEqual([transfers[0], transfers[1]]);
    expect(ownTransfers(transfers, "luis")).toEqual([transfers[1]]);
    expect(ownTransfers(transfers, "sol")).toEqual([transfers[2]]);
    expect(ownTransfers(transfers, "otra")).toEqual([]);
  });

  it("no confunde pagos a personas distintas", () => {
    expect(transfers.map((t) => isPaid(payments, t))).toEqual([true, false, false]);
  });

  it("habla según quién mira", () => {
    const [t] = transfers;
    expect(transferSentence(t, "luis", nameOf, false)).toEqual(["Ana le debe transferir", "a Pedro"]);
    expect(transferSentence(t, "ana", nameOf, false)).toEqual(["Debes transferir", "a Pedro"]);
    expect(transferSentence(t, "pedro", nameOf, false)).toEqual(["Ana te debe transferir", ""]);
    expect(transferSentence(t, "ana", nameOf, true)).toEqual(["Le pagaste", "a Pedro"]);
  });
});
