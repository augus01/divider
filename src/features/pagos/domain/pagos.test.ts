import { describe, expect, it } from "vitest";
import { PAYOUT_DAYS } from "@/shared/retention";
import { incoming, isPaid, transferSentence } from "./payments";
import { checkPayout, EMPTY_PAYOUT, payoutExpired, transferText } from "./payout";
import { formatRut, parseRut } from "./rut";

const valid = {
  holder_name: " Pedro Soto ", rut: "12.345.678-5", bank: "Banco de Chile",
  account_type: "Cuenta corriente", account_number: "00-123 4567", email: " pedro@correo.cl ",
};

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
    expect(formatRut("123456785")).toBe("12.345.678-5");
    expect(formatRut("1234")).toBe("1234");
  });
});

describe("datos de transferencia", () => {
  it("limpia lo que se guarda", () => {
    expect(checkPayout(valid)).toEqual({
      value: { ...valid, holder_name: "Pedro Soto", rut: "12345678-5", account_number: "001234567", email: "pedro@correo.cl" },
      errors: {},
    });
  });

  it("pide todos los campos salvo el RUT", () => {
    expect(Object.keys(checkPayout(EMPTY_PAYOUT).errors)).toEqual(Object.keys(EMPTY_PAYOUT).filter((key) => key !== "rut"));
    expect(checkPayout({ ...valid, rut: " " })).toMatchObject({ value: { rut: null }, errors: {} });
    expect(checkPayout({ ...valid, rut: "12.345.678-9" }).errors.rut).toBe("Revisa el RUT: no es válido.");
  });

  it("copia un dato por línea, con el monto al final", () => {
    expect(transferText(checkPayout(valid).value, "$12.400")).toBe(
      "Pedro Soto\n12.345.678-5\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl\n$12.400",
    );
  });

  it("omite la línea del RUT si no se guardó", () => {
    const { value } = checkPayout({ ...valid, rut: "" });
    expect(transferText(value, "$12.400")).toBe(
      "Pedro Soto\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl\n$12.400",
    );
    expect(transferText({ ...value, rut: "" }, "$12.400")).toBe(transferText(value, "$12.400"));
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

  it("no confunde pagos a personas distintas", () => {
    expect(transfers.map((t) => isPaid(payments, t))).toEqual([true, false, false]);
  });

  it("habla según quién mira", () => {
    const [t] = transfers;
    expect(transferSentence(t, "luis", nameOf, false)).toEqual(["Ana le debe", "a Pedro"]);
    expect(transferSentence(t, "ana", nameOf, false)).toEqual(["Le debes", "a Pedro"]);
    expect(transferSentence(t, "pedro", nameOf, false)).toEqual(["Ana te debe", ""]);
    expect(transferSentence(t, "ana", nameOf, true)).toEqual(["Le pagaste", "a Pedro"]);
  });
});
