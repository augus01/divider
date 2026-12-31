/** Emisión de métricas de negocio en formato CloudWatch Embedded Metric Format (EMF). */

export const METRIC_NAMESPACE = "Divider/App";
export const MAX_CUSTOM_METRICS = 10;

export type MetricUnit = "Count" | "Seconds";

export const METRIC_DEFINITIONS = {
  ReceiptsParsed: "Count",
  ReceiptParseSeconds: "Seconds",
  ReceiptsBalancedWithoutEdit: "Count",
  BedrockInputTokens: "Count",
  BedrockOutputTokens: "Count",
  BillsClosed: "Count",
} as const satisfies Record<string, MetricUnit>;

export type MetricName = keyof typeof METRIC_DEFINITIONS;
export type MetricValues = Partial<Record<MetricName, number>>;

export type EmfPayload = {
  _aws: {
    Timestamp: number;
    CloudWatchMetrics: [
      {
        Namespace: typeof METRIC_NAMESPACE;
        Dimensions: [["Environment"]];
        Metrics: { Name: MetricName; Unit: MetricUnit }[];
      },
    ];
  };
  Environment: string;
} & Partial<Record<MetricName, number>>;

function resolveEnvironment(): string {
  const raw = process.env.AMPLIFY_ENV || process.env.NODE_ENV || "production";
  return /^[a-zA-Z0-9_-]{1,32}$/.test(raw) ? raw : "production";
}

export function buildEmfPayload(values: MetricValues, now = Date.now(), environment = resolveEnvironment()): EmfPayload | null {
  const entries = (Object.entries(values) as [MetricName, number | undefined][]).filter(
    (entry): entry is [MetricName, number] =>
      entry[0] in METRIC_DEFINITIONS && typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] >= 0,
  );
  if (entries.length === 0) return null;

  const payload: EmfPayload = {
    _aws: {
      Timestamp: now,
      CloudWatchMetrics: [
        {
          Namespace: METRIC_NAMESPACE,
          Dimensions: [["Environment"]],
          Metrics: entries.map(([Name]) => ({ Name, Unit: METRIC_DEFINITIONS[Name] })),
        },
      ],
    },
    Environment: environment,
  };
  for (const [name, value] of entries) payload[name] = value;
  return payload;
}

export function emitMetrics(
  values: MetricValues,
  write: (line: string) => void = (line) => { process.stdout.write(line); },
): EmfPayload | null {
  const payload = buildEmfPayload(values);
  if (!payload) return null;
  write(`${JSON.stringify(payload)}\n`);
  return payload;
}
