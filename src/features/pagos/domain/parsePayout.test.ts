import { describe, expect, it } from "vitest";
import { parsePayout } from "./parsePayout";
import { missingFields, payoutText } from "./payout";

const pedro = {
  holder_name: "Pedro Soto", document_id: "12345678-5", bank: "Banco de Chile",
  account_type: "Cuenta corriente", account_number: "001234567", email: "pedro@correo.cl",
};

describe("parsePayout", () => {
  it("separa el texto con viñetas, negritas, aclaraciones y cédula", () => {
    const parsed = parsePayout(`**Datos para Transferencia**
- **Banco:** Banco de Venezuela (0102)
- **Tipo de Cuenta:** Corriente
- **Número de Cuenta:** 0102-0123-45-0000123456 *(20 dígitos)*
- **Titular:** María Pérez
- **Cédula / RIF:** V-12.345.678 *(o J-12345678-9 si es empresa)*
- **Correo electrónico:** maria.perez@ejemplo.com *(opcional, para comprobante)*`);
    expect(parsed).toEqual({
      holder_name: "María Pérez", document_id: "V-12345678", bank: "Banco de Venezuela",
      account_type: "Cuenta corriente", account_number: "01020123450000123456", email: "maria.perez@ejemplo.com",
    });
    expect(missingFields(parsed)).toEqual([]);
  });

  it.each([
    ["con etiquetas", "Nombre: Pedro Soto\nRUT: 12.345.678-5\nBanco: Banco de Chile\nTipo de cuenta: Cuenta Corriente\nN° de cuenta: 00-123-4567\nEmail: pedro@correo.cl"],
    ["sin etiquetas", "Pedro Soto\n12.345.678-5\nBanco de Chile\nCuenta Corriente\n001234567\npedro@correo.cl\n$12.400"],
    ["con un saludo y el tipo junto al número", "Hola, te paso mis datos\nPedro Soto\nRut 12345678-5\nBanco Chile\nCta. Corriente 00-123-4567\npedro@correo.cl"],
    ["con la etiqueta en una línea y el dato en la otra", "Titular:\nPedro Soto\nRUT:\n123456785\nBanco:\nChile\nTipo de cuenta:\nCorriente\nNúmero de cuenta:\n001234567\nCorreo:\npedro@correo.cl"],
    ["con el tipo como etiqueta", "Nombre del titular: Pedro Soto\nRUT titular: 12.345.678-5\nNombre del banco: Banco de Chile\nCuenta corriente: 001234567\nCorreo: pedro@correo.cl"],
    ["en una sola línea", "Pedro Soto, 12.345.678-5, Banco de Chile, Cuenta corriente, 001234567, pedro@correo.cl"],
    ["con el RUT sin guion", "Pedro Soto\n123456785\nBanco de Chile\nCuenta corriente\n001234567\npedro@correo.cl"],
    ["con saltos de Windows", "Nombre: Pedro Soto\r\nRUT: 12.345.678-5\r\nBanco: Banco de Chile\r\nTipo: Corriente\r\nCuenta: 001234567\r\nMail: pedro@correo.cl"],
  ])("lee los datos %s", (_, text) => expect(parsePayout(text)).toEqual(pedro));

  it("reconoce la Cuenta RUT sin confundirla con el RUT", () => {
    const expected = { document_id: "12345678-5", bank: "BancoEstado", account_type: "Cuenta RUT", account_number: "12345678" };
    expect(parsePayout("Pedro Soto\n12.345.678-5\nBanco Estado\nCuenta RUT\n12345678")).toMatchObject(expected);
    expect(parsePayout("Pedro Soto\nRUT: 12.345.678-5\nBancoEstado\nCuentaRUT: 12345678")).toMatchObject(expected);
  });

  it("lee un RIF de empresa y un correo con guion bajo", () => {
    expect(parsePayout("RIF: J-12345678-9\nCorreo: pago_s@ejemplo.com")).toMatchObject({ document_id: "J-12345678-9", email: "pago_s@ejemplo.com" });
  });

  it("dice qué falta; el documento y el correo son opcionales", () => {
    const missing = (text: string) => missingFields(parsePayout(text)).map(({ field }) => field);
    const noDocument = "Pedro Soto\nBanco de Chile\nCuenta corriente\n001234567";
    expect(parsePayout(noDocument)).toMatchObject({ document_id: null, email: "" });
    expect(missing(noDocument)).toEqual([]);
    expect(missing("Pedro Soto\n12.345.678-9\nBanco de Chile\nCuenta corriente\n001234567")).toEqual(["document_id"]);
    expect(missing("")).toEqual(["holder_name", "bank", "account_type", "account_number"]);
  });

  it("vuelve a leer lo que muestra al editar en español e inglés", () => {
    expect(parsePayout(payoutText(pedro))).toEqual(pedro);
    expect(parsePayout(payoutText(pedro, "en"))).toEqual(pedro);
    const maria = { ...pedro, document_id: "V-12345678", bank: "Banco de Venezuela", email: "" };
    expect(parsePayout(payoutText(maria))).toEqual(maria);
    expect(parsePayout(payoutText(maria, "en"))).toEqual(maria);
    const english = parsePayout("Name: Alex Rivera\nID: 12.345.678-5\nBank: Banco de Chile\nAccount type: Checking\nAccount number: 001234567\nEmail: alex@example.com");
    expect(english).toEqual({
      holder_name: "Alex Rivera", document_id: "12345678-5", bank: "Banco de Chile",
      account_type: "Checking", account_number: "001234567", email: "alex@example.com",
    });
  });
});
