import { describe, expect, it } from "vitest";
import { failureMessage, MAX_AMOUNT_MESSAGE } from "./errors";

describe("failureMessage", () => {
  const fallback = "No pudimos guardar la boleta. Intenta de nuevo.";

  it("explains the limit when an amount does not fit in the database", () => {
    expect(MAX_AMOUNT_MESSAGE).toBe("El monto no puede superar $100.000.000.");
    expect(failureMessage({ code: "22003", message: 'value "65000000000000" is out of range for type integer' }, fallback)).toBe(MAX_AMOUNT_MESSAGE);
    expect(failureMessage({ code: "23514", message: 'new row for relation "receipts" violates check constraint "receipts_amount_limit"' }, fallback)).toBe(MAX_AMOUNT_MESSAGE);
  });

  it("translates the fixed texts the database raises", () => {
    expect(failureMessage({ message: "bill closed" }, fallback)).toBe("La salida ya está cerrada.");
    expect(failureMessage({ message: "TypeError: Failed to fetch" }, fallback)).toBe("No hay conexión. Revisa tu internet e intenta de nuevo.");
    expect(failureMessage({ status: 401, message: "Tu sesión venció." }, fallback)).toBe("Tu sesión venció. Recarga la página e intenta de nuevo.");
    expect(failureMessage({ status: 401, message: "Unauthorized" }, fallback)).toBe("Tu sesión venció. Recarga la página e intenta de nuevo.");
    expect(failureMessage({ message: "Tu sesión venció." }, fallback)).toBe("Tu sesión venció. Recarga la página e intenta de nuevo.");
  });

  it.each([
    'null value in column "name" of relation "items" violates not-null constraint',
    'invalid input syntax for type uuid: "x"',
    "permission denied for table bills",
  ])("never shows a technical message: %s", (message) => {
    expect(failureMessage({ message }, fallback)).toBe(fallback);
  });
});
