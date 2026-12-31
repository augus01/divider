import { describe, expect, it, vi } from "vitest";
import { buildFixedSummary, type SummaryInput } from "../src/shared/summary.ts";
import { draftVerifiedSummary } from "./summary.ts";

const sample: SummaryInput = {
  merchant: "La Fuente",
  currency: "CLP",
  total: 12000,
  shares: [
    { userId: "u1", name: "Ana", amount: 7000 },
    { userId: "u2", name: "Diego", amount: 5000 },
  ],
  transfers: [
    { fromId: "u2", fromName: "Diego", toId: "u1", toName: "Ana", amount: 5000 },
  ],
};

describe("draftVerifiedSummary", () => {
  it("usa la redacción de Bedrock cuando los números coinciden y emite métricas de tokens", async () => {
    const writes: string[] = [];
    const spy = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      writes.push(String(chunk));
      return true;
    });
    try {
      const result = await draftVerifiedSummary(sample, async () => ({
        text: "Así quedó La Fuente, total $12.000. Ana puso $7.000 y Diego $5.000. Diego le transfiere $5.000 a Ana.",
        usage: { inputTokens: 140, outputTokens: 48 },
      }));
      expect(result.source).toBe("bedrock");
      expect(result.text).toContain("$12.000");
      expect(writes.length).toBe(1);
      const emf = JSON.parse(writes[0]) as Record<string, unknown>;
      expect(emf.BedrockInputTokens).toBe(140);
      expect(emf.BedrockOutputTokens).toBe(48);
    } finally {
      spy.mockRestore();
    }
  });

  it("redacta y respalda en inglés cuando locale es en", async () => {
    const ok = await draftVerifiedSummary(
      sample,
      async (_input, locale) => ({
        text: locale === "en"
          ? "Here is the summary for La Fuente, total $12,000. Ana covered $7,000 and Diego $5,000. Diego pays $5,000 to Ana."
          : "",
      }),
      "en",
    );
    expect(ok.source).toBe("bedrock");
    expect(ok.text).toContain("Here is the summary for La Fuente");

    const fallback = await draftVerifiedSummary(
      sample,
      async () => ({ text: "Wrong numbers: Ana $8,000 and Diego $4,000." }),
      "en",
    );
    expect(fallback.source).toBe("template");
    expect(fallback.text).toBe(buildFixedSummary(sample, "en"));
  });

  it("vuelve a la plantilla fija si Bedrock cambia un número", async () => {
    const result = await draftVerifiedSummary(sample, async () => ({
      text: "Así quedó La Fuente, total $12.000. Ana puso $7.500 y Diego $4.500. Diego le transfiere $4.500 a Ana.",
    }));
    expect(result.source).toBe("template");
    expect(result.text).toBe(buildFixedSummary(sample));
  });

  it("vuelve a la plantilla fija si Bedrock lanza un error", async () => {
    const result = await draftVerifiedSummary(sample, async () => {
      throw new Error("Bedrock timeout");
    });
    expect(result.source).toBe("template");
    expect(result.text).toBe(buildFixedSummary(sample));
  });
});
