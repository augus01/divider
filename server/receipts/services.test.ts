import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { receiptServices } from "./services.ts";

const mocks = vi.hoisted(() => ({
  s3: { create: vi.fn(), send: vi.fn() },
  bedrock: { create: vi.fn(), send: vi.fn() },
}));

vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...await original(),
  S3Client: class {
    constructor(config: unknown) { mocks.s3.create(config); }
    send = mocks.s3.send;
  },
}));

vi.mock("@aws-sdk/client-bedrock-runtime", async (original) => ({
  ...await original(),
  BedrockRuntimeClient: class {
    constructor(config: unknown) { mocks.bedrock.create(config); }
    send = mocks.bedrock.send;
  },
}));

const config = { url: "https://backend.example", key: "publishable" };
const photo = new Uint8Array([1, 2, 3]);
const draft = { items: [{ name: "Café", line_total: "2000" }] };
const profileId = "global.anthropic.claude-haiku-4-5-20251001-v1:0";
const novaId = "us.amazon.nova-pro-v1:0";
const novaArn = "arn:aws:bedrock:us-east-2:000000000000:inference-profile/" + novaId;
const transcript = { output: { message: { content: [{ toolUse: { name: "record_receipt", input: draft } }] } } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BUCKET_NAME", "divider-receipts");
  vi.stubEnv("BUCKET_REGION", "us-east-2");
  vi.stubEnv("BEDROCK_REGION", "us-east-1");
  vi.stubEnv("BEDROCK_MODEL_ID", undefined);
  vi.stubEnv("AI_MODEL_ID", undefined);
  vi.stubEnv("RESOURCE_ARN", undefined);
  mocks.bedrock.send.mockResolvedValue(transcript);
});
afterEach(() => vi.unstubAllEnvs());

it("uses the injected S3 name and Region for private receipt writes and reads", async () => {
  const services = receiptServices(config);
  const key = "receipts/bill/first/photo";
  mocks.s3.send.mockResolvedValueOnce({}).mockResolvedValueOnce({
    ContentLength: photo.length, Body: { transformToByteArray: async () => photo },
  });
  await services.put(key, photo, "jpeg");
  await expect(services.get(key)).resolves.toEqual(photo);
  expect(mocks.s3.create).toHaveBeenCalledWith({ region: "us-east-2" });
  expect(mocks.s3.send.mock.calls.map(([command]) => command.input.Bucket)).toEqual(["divider-receipts", "divider-receipts"]);
});

it("uses the injected BEDROCK_MODEL_ID ahead of the configured fallback", async () => {
  vi.stubEnv("BEDROCK_MODEL_ID", profileId);
  vi.stubEnv("AI_MODEL_ID", "other-model");
  await expect(receiptServices(config).transcribe(photo, "jpeg")).resolves.toEqual(draft);
  expect(mocks.bedrock.create).toHaveBeenCalledWith({ region: "us-east-1" });
  const [command] = mocks.bedrock.send.mock.calls[0];
  expect(command.input).toMatchObject({
    modelId: profileId,
    inferenceConfig: { maxTokens: 4096 },
    toolConfig: { tools: [{ toolSpec: { name: "record_receipt" } }], toolChoice: { any: {} } },
  });
  expect(command.input.inferenceConfig).not.toHaveProperty("temperature");
});

it.each([["", novaId], ["configured-model", "configured-model"]])(
  "resolves the model when no pinned ID is injected (AI_MODEL_ID=%j)",
  async (configured, expected) => {
    vi.stubEnv("BEDROCK_MODEL_ID", "");
    vi.stubEnv("AI_MODEL_ID", configured);
    await receiptServices(config).transcribe(photo, "jpeg");
    expect(mocks.bedrock.send.mock.calls[0][0].input.modelId).toBe(expected);
  },
);

it.each([["amazon.nova-pro-v1:0", novaId], [novaId, novaId], [novaArn, novaArn]])(
  "requests the named receipt tool for Nova Pro (%s)",
  async (configured, modelId) => {
    vi.stubEnv("BEDROCK_MODEL_ID", configured);
    await expect(receiptServices(config).transcribe(photo, "png")).resolves.toEqual(draft);
    const { input } = mocks.bedrock.send.mock.calls[0][0];
    expect(input).toMatchObject({ modelId, toolConfig: { toolChoice: { tool: { name: "record_receipt" } } } });
    const schema = input.toolConfig.tools[0].toolSpec.inputSchema.json;
    expect(Object.keys(schema)).toEqual(["type", "properties", "required"]);
    expect(Object.keys(schema.properties)).toEqual(expect.arrayContaining([
      "tax_net", "tax_iva", "total_without_tip", "tip_amount", "tip_percent",
    ]));
    expect(schema.properties).not.toHaveProperty("discounts_summary");
    expect(Object.keys(schema.properties.items.items.properties)[0]).toBe("qty");
    expect(schema.properties.items.items.required).toEqual(["qty", "name", "line_total"]);
  },
);

it.each([undefined, "amazon.nova-pro-v1:0"])("uses the custom inference profile and its region with pin %s", async (pin) => {
  vi.stubEnv("BEDROCK_MODEL_ID", pin);
  vi.stubEnv("BEDROCK_REGION", undefined);
  vi.stubEnv("RESOURCE_ARN", novaArn);
  vi.stubEnv("AI_MODEL_ID", "configured-model");
  await expect(receiptServices(config).transcribe(photo, "png")).resolves.toEqual(draft);
  expect(mocks.bedrock.create).toHaveBeenCalledWith({ region: "us-east-2" });
  expect(mocks.bedrock.send.mock.calls[0][0].input.modelId).toBe(novaArn);
});

it("keeps the explicit model and region ahead of the custom integration", async () => {
  vi.stubEnv("BEDROCK_MODEL_ID", profileId);
  vi.stubEnv("RESOURCE_ARN", novaArn);
  await receiptServices(config).transcribe(photo, "png");
  expect(mocks.bedrock.create).toHaveBeenCalledWith({ region: "us-east-1" });
  expect(mocks.bedrock.send.mock.calls[0][0].input.modelId).toBe(profileId);
});

it.each(["amazon.nova-pro-v1:0", "amazon.nova-lite-v1:0"])("normalizes the bare catalog model %s in a US region", async (modelId) => {
  vi.stubEnv("BEDROCK_MODEL_ID", modelId);
  vi.stubEnv("BEDROCK_REGION", "us-east-2");
  await receiptServices(config).transcribe(photo, "png");
  expect(mocks.bedrock.create).toHaveBeenCalledWith({ region: "us-east-2" });
  expect(mocks.bedrock.send.mock.calls[0][0].input.modelId).toBe("us." + modelId);
});

it("does not rewrite a bare model to a US profile in a non-US region", async () => {
  vi.stubEnv("BEDROCK_MODEL_ID", "amazon.nova-pro-v1:0");
  vi.stubEnv("BEDROCK_REGION", "eu-west-1");
  await receiptServices(config).transcribe(photo, "png");
  expect(mocks.bedrock.send.mock.calls[0][0].input.modelId).toBe("amazon.nova-pro-v1:0");
});

it("preserves Bedrock failure context for server logging", async () => {
  const cause = new Error("Invalid tool schema");
  mocks.bedrock.send.mockRejectedValue(cause);
  await expect(receiptServices(config).transcribe(photo, "png")).rejects.toMatchObject({
    cause, modelId: novaId, region: "us-east-1",
  });
});

it("fails without storage or Bedrock connection settings instead of using an arbitrary Region", async () => {
  vi.stubEnv("BEDROCK_REGION", "");
  vi.stubEnv("RESOURCE_ARN", "arn:aws:sqs:us-east-2:000000000000:unrelated");
  await expect(receiptServices(config).transcribe(photo, "jpeg")).rejects.toMatchObject({ status: 503 });
  expect(mocks.bedrock.create).not.toHaveBeenCalled();
  vi.stubEnv("BUCKET_NAME", "");
  expect(() => receiptServices(config)).toThrow("Falta conectar el almacenamiento de boletas.");
});
