import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildEmfPayload, emitMetrics, MAX_CUSTOM_METRICS, METRIC_DEFINITIONS, METRIC_NAMESPACE } from "./metrics.ts";

describe("CloudWatch EMF metrics", () => {
  it("mantiene el catálogo estrictamente en 10 métricas propias o menos", () => {
    const names = Object.keys(METRIC_DEFINITIONS);
    expect(names.length).toBeGreaterThanOrEqual(6);
    expect(names.length).toBeLessThanOrEqual(MAX_CUSTOM_METRICS);
    expect(MAX_CUSTOM_METRICS).toBe(10);
  });

  it("serializa una línea JSON válida en formato EMF", () => {
    const lines: string[] = [];
    const payload = emitMetrics(
      {
        ReceiptsParsed: 1,
        ReceiptParseSeconds: 2.35,
        ReceiptsBalancedWithoutEdit: 1,
        BedrockInputTokens: 900,
        BedrockOutputTokens: 180,
      },
      (line) => { lines.push(line); },
    );

    expect(payload).not.toBeNull();
    expect(lines).toHaveLength(1);
    expect(lines[0].endsWith("\n")).toBe(true);
    const parsed = JSON.parse(lines[0]) as {
      _aws: {
        Timestamp: number;
        CloudWatchMetrics: [{ Namespace: string; Dimensions: string[][]; Metrics: { Name: string; Unit: string }[] }];
      };
      Environment: string;
      ReceiptsParsed: number;
      ReceiptParseSeconds: number;
      ReceiptsBalancedWithoutEdit: number;
      BedrockInputTokens: number;
      BedrockOutputTokens: number;
    };
    expect(parsed._aws.CloudWatchMetrics[0].Namespace).toBe(METRIC_NAMESPACE);
    expect(parsed._aws.CloudWatchMetrics[0].Dimensions).toEqual([["Environment"]]);
    expect(parsed._aws.CloudWatchMetrics[0].Metrics).toEqual([
      { Name: "ReceiptsParsed", Unit: "Count" },
      { Name: "ReceiptParseSeconds", Unit: "Seconds" },
      { Name: "ReceiptsBalancedWithoutEdit", Unit: "Count" },
      { Name: "BedrockInputTokens", Unit: "Count" },
      { Name: "BedrockOutputTokens", Unit: "Count" },
    ]);
    expect(parsed.ReceiptsParsed).toBe(1);
    expect(parsed.ReceiptParseSeconds).toBe(2.35);
  });

  it("ignora valores inválidos o negativos y no escribe si no hay métricas válidas", () => {
    expect(buildEmfPayload({ BillsClosed: -1 })).toBeNull();
    expect(buildEmfPayload({ ReceiptParseSeconds: Number.NaN })).toBeNull();
    const writes: string[] = [];
    expect(emitMetrics({}, (l) => { writes.push(l); })).toBeNull();
    expect(writes).toHaveLength(0);
  });

  it("incluye JSON válidos de dashboard y alarma 5xx en docs/OBSERVABILIDAD.md", () => {
    const doc = readFileSync(new URL("../docs/OBSERVABILIDAD.md", import.meta.url), "utf8");
    const jsonBlocks = Array.from(doc.matchAll(/```json\r?\n([\s\S]*?)```/g), ([, body]) => JSON.parse(body) as Record<string, unknown>);
    expect(jsonBlocks.length).toBeGreaterThanOrEqual(2);

    const dashboard = jsonBlocks[0];
    expect(Array.isArray(dashboard.widgets)).toBe(true);
    expect((dashboard.widgets as unknown[]).length).toBeGreaterThanOrEqual(3);

    const alarm = jsonBlocks[1];
    expect(alarm.AlarmName).toBe("divider-5xx-errors");
    expect(alarm.TreatMissingData).toBe("notBreaching");
    expect(Array.isArray(alarm.Metrics)).toBe(true);
  });
});
