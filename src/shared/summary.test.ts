import { describe, expect, it } from "vitest";
import { appendBankDetails, buildFixedSummary, verifySummaryNumbers, whatsappShareUrl, type SummaryInput } from "./summary.ts";

const sample: SummaryInput = {
  merchant: "Café La Esquina",
  currency: "CLP",
  total: 10000,
  shares: [
    { userId: "u1", name: "Augusto", amount: 3500 },
    { userId: "u2", name: "Cata", amount: 2500 },
    { userId: "u3", name: "Benja", amount: 3000 },
    { userId: "u4", name: "Sofi", amount: 1000 },
  ],
  transfers: [
    { fromId: "u2", fromName: "Cata", toId: "u1", toName: "Augusto", amount: 2500 },
    { fromId: "u3", fromName: "Benja", toId: "u1", toName: "Augusto", amount: 3000 },
    { fromId: "u4", fromName: "Sofi", toId: "u1", toName: "Augusto", amount: 1000 },
  ],
};

describe("resumen para compartir", () => {
  it("arma una plantilla fija exacta sin datos bancarios", () => {
    const text = buildFixedSummary(sample);
    expect(text).toContain("Resumen de Café La Esquina");
    expect(text).toContain("Total: $10.000");
    expect(text).toContain("- Augusto: $3.500");
    expect(text).toContain("- Cata a Augusto: $2.500");
    expect(verifySummaryNumbers(text, sample)).toBe(true);
  });

  it("arma la plantilla fija en inglés y verifica montos con punto o coma", () => {
    const text = buildFixedSummary(sample, "en");
    expect(text).toContain("Summary for Café La Esquina");
    expect(text).toContain("Each person's share:");
    expect(text).toContain("Who pays whom:");
    expect(text).toContain("- Cata pays Augusto: $2.500");
    expect(verifySummaryNumbers(text, sample)).toBe(true);

    const commaFormatted = [
      "Bill summary for Café La Esquina (total $10,000):",
      "Augusto $3,500, Cata $2,500, Benja $3,000, and Sofi $1,000.",
      "Transfers to Augusto: Cata $2,500, Benja $3,000, and Sofi $1,000.",
    ].join("\n");
    expect(verifySummaryNumbers(commaFormatted, sample)).toBe(true);
  });

  it("acepta una redacción chilena de Bedrock cuando todos los números coinciden", () => {
    const aiText = [
      "Cabros, así quedó la cuenta de Café La Esquina (total $10.000):",
      "Augusto puso $3.500, Cata $2.500, Benja $3.000 y Sofi $1.000.",
      "Para quedar al día le transfieren a Augusto: Cata $2.500, Benja $3.000 y Sofi $1.000.",
    ].join("\n");
    expect(verifySummaryNumbers(aiText, sample)).toBe(true);
  });

  it("rechaza una redacción si altera un monto, omite una transferencia o inventa un número", () => {
    const altered = [
      "Cuenta de Café La Esquina, total $10.000.",
      "Augusto $3.500, Cata $2.600, Benja $3.000, Sofi $1.000.",
      "Transfieren a Augusto: Cata $2.500, Benja $3.000, Sofi $1.000.",
    ].join("\n");
    expect(verifySummaryNumbers(altered, sample)).toBe(false);

    const missingTransfer = [
      "Cuenta de Café La Esquina, total $10.000.",
      "Augusto $3.500, Cata $2.500, Benja $3.000, Sofi $1.000.",
      "Transfieren a Augusto: Cata $2.500 y Benja $3.000.",
    ].join("\n");
    expect(verifySummaryNumbers(missingTransfer, sample)).toBe(false);

    const inventedNumber = [
      "Cuenta de Café La Esquina para 4 amigos, total $10.000.",
      "Augusto $3.500, Cata $2.500, Benja $3.000, Sofi $1.000.",
      "Transfieren a Augusto: Cata $2.500, Benja $3.000, Sofi $1.000.",
    ].join("\n");
    expect(verifySummaryNumbers(inventedNumber, sample)).toBe(false);
  });

  it("permite números que forman parte del nombre del local", () => {
    const numberedMerchant: SummaryInput = {
      ...sample,
      merchant: "Local 42",
    };
    const text = buildFixedSummary(numberedMerchant);
    expect(verifySummaryNumbers(text, numberedMerchant)).toBe(true);
  });

  it("anexa datos bancarios en español e inglés solo al pasar bloques y arma link de WhatsApp", () => {
    const base = buildFixedSummary(sample);
    expect(appendBankDetails(base, [])).toBe(base);
    const withBank = appendBankDetails(base, [{ payeeName: "Augusto", lines: ["Banco Estado", "Cuenta Vista", "12345678"] }]);
    expect(withBank).toContain("Datos para transferir:");
    expect(withBank).toContain("12345678");

    const baseEn = buildFixedSummary(sample, "en");
    const withBankEn = appendBankDetails(baseEn, [{ payeeName: "Augusto", lines: ["Banco Estado", "Checking", "12345678"] }], "en");
    expect(withBankEn).toContain("Bank transfer details:");
    expect(withBankEn).toContain("12345678");
    expect(whatsappShareUrl(base)).toBe(`https://wa.me/?text=${encodeURIComponent(base)}`);
  });
});
