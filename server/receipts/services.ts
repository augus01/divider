import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { RawReceipt } from "../../src/shared/receipt.ts";
import type { Backend } from "../auth/backend.ts";
import { BedrockError } from "../error-log.ts";
import { HttpError } from "../http.ts";
import { SYSTEM, TOOL } from "./prompt.ts";

export const imageLimit = Math.floor(3.5 * 1024 * 1024);
const DEFAULT_BEDROCK_MODEL_ID = "us.amazon.nova-pro-v1:0";
const bedrockArn = /^arn:aws:bedrock:([a-z]{2}(?:-[a-z]+)+-\d+):(?:\d{12})?:(\S+)$/;
const bareNova = /^amazon\.nova-(?:pro|lite)-v1:0$/;
const novaPro = /^(?:(?:[a-z]+\.)?amazon\.nova-pro-v1:0|arn:[^/]+\/(?:[a-z]+\.)?amazon\.nova-pro-v1:0)$/;
export type Format = "jpeg" | "png" | "webp";
export type BedrockUsage = { inputTokens: number; outputTokens: number };
export type ReceiptServices = {
  put: (key: string, bytes: Uint8Array, format: Format) => Promise<void>;
  get: (key: string) => Promise<Uint8Array>;
  remove: (key: string) => Promise<void>;
  transcribe: (bytes: Uint8Array, format: Format) => Promise<RawReceipt>;
  consumeUsage?: () => BedrockUsage | null;
};

export function resolveBedrockConfig() {
  const resource = process.env.RESOURCE_ARN?.match(bedrockArn);
  const bedrockRegion = process.env.BEDROCK_REGION || resource?.[1];
  const pinnedModel = process.env.BEDROCK_MODEL_ID;
  const profileOverridesPin = pinnedModel === "amazon.nova-pro-v1:0" &&
    /^(?:application-)?inference-profile\/.+/.test(resource?.[2] ?? "");
  const modelId = (profileOverridesPin ? undefined : pinnedModel) || resource?.[0] ||
    process.env.AI_MODEL_ID || DEFAULT_BEDROCK_MODEL_ID;
  const model = bedrockRegion?.startsWith("us-") && bareNova.test(modelId) ? "us." + modelId : modelId;
  return { bedrockRegion, model };
}

function localServices(): ReceiptServices {
  const path = (key: string) => join(".secrets", "local-receipts", key);
  return {
    async put(key, bytes) {
      const file = path(key);
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
    },
    async get(key) {
      return readFile(path(key));
    },
    async remove(key) {
      await unlink(path(key)).catch((error: unknown) => {
        if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
      });
    },
    async transcribe() {
      return { currency: "CLP", merchant: "Boleta de prueba", items: [{ name: "Pizza", line_total: "12000" }], total: "12000" };
    },
  };
}

export function receiptServices(config: Backend): ReceiptServices {
  if (process.env.DIVIDER_LOCAL_RECEIPTS === "1" && !process.env.AMPLIFY_DEPLOYMENT_ID &&
      ["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.url).hostname)) return localServices();

  const bucket = process.env.BUCKET_NAME;
  const bucketRegion = process.env.BUCKET_REGION;
  const { bedrockRegion, model } = resolveBedrockConfig();
  if (!bucket || !bucketRegion) throw new HttpError(503, "Falta conectar el almacenamiento de boletas.");
  const s3 = new S3Client({ region: bucketRegion });
  let lastUsage: BedrockUsage | null = null;
  return {
    async put(key, bytes, format) {
      await s3.send(new PutObjectCommand({
        Bucket: bucket, Key: key, Body: bytes, ContentType: `image/${format}`, IfNoneMatch: "*",
      }), { abortSignal: AbortSignal.timeout(10000) });
    },
    async get(key) {
      const { Body, ContentLength } = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(10000) });
      if (!Body || ContentLength === undefined || ContentLength > imageLimit) {
        if (Body && "destroy" in Body) Body.destroy();
        throw new HttpError(422, "No pudimos leer la foto.");
      }
      return Body.transformToByteArray();
    },
    async remove(key) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(10000) });
    },
    consumeUsage() {
      const usage = lastUsage;
      lastUsage = null;
      return usage;
    },
    async transcribe(bytes, format) {
      lastUsage = null;
      if (!bedrockRegion) throw new HttpError(503, "Falta conectar el modelo de lectura de boletas.");
      const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });
      const command = new ConverseCommand({
        modelId: model,
        system: [{ text: SYSTEM }],
        messages: [{ role: "user", content: [
          { image: { format, source: { bytes } } },
          { text: "Transcribe esta boleta." },
        ] }],
        inferenceConfig: { maxTokens: 4096 },
        toolConfig: {
          tools: [TOOL],
          toolChoice: novaPro.test(model) ? { tool: { name: TOOL.toolSpec.name } } : { any: {} },
        },
      });
      const result = await bedrock.send(command, { abortSignal: AbortSignal.timeout(25000) }).catch((error: unknown) => {
        throw new BedrockError(model, bedrockRegion, error);
      });
      if (result.usage) {
        lastUsage = {
          inputTokens: result.usage.inputTokens ?? 0,
          outputTokens: result.usage.outputTokens ?? 0,
        };
      }
      const draft = result.output?.message?.content?.find((block) => block.toolUse?.name === TOOL.toolSpec.name)?.toolUse?.input;
      if (!draft || typeof draft !== "object" || !("items" in draft) || !Array.isArray(draft.items)) {
        throw new HttpError(502, "El modelo no devolvió la transcripción.");
      }
      return draft as RawReceipt;
    },
  };
}
