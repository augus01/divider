const safeMessages = [
  /\bAccess Denied\b/i,
  /\bnot authorized to perform\b/i,
  /\bsecurity token included in the request is (?:invalid|expired)\b/i,
  /\bCould not load credentials from any providers\b/i,
  /\b(?:model identifier is invalid|model ID is invalid|do not have access to the model|don't have access to the model)\b/i,
  /\bon-demand throughput (?:isn't|is not) supported\b/i,
  /\b(?:tool choice|toolChoice|temperature) is not supported\b/i,
  /\b(?:The operation was aborted|The request has been aborted|The operation was aborted due to timeout|Request timed out)\b/i,
  /\bAt least one of the pre-conditions you specified did not hold\b/i,
  /\bThe specified bucket does not exist\b/i,
  /\b(?:Service unavailable|Too many requests|Rate exceeded)\b/i,
];

function describe(error: unknown) {
  const name = error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name) ? error.name : "UnknownError";
  // Service messages can echo submitted values. Log recognized diagnostic phrases, not the raw message.
  const rawMessage = error instanceof Error ? error.message : "";
  const message = safeMessages.map((pattern) => rawMessage.match(pattern)?.[0]).find(Boolean) ?? "Unrecognized error message omitted";
  const metadata = error instanceof Error && "$metadata" in error ? error.$metadata : undefined;
  const status = metadata && typeof metadata === "object" && "httpStatusCode" in metadata ? metadata.httpStatusCode : undefined;
  const id = metadata && typeof metadata === "object" && "requestId" in metadata ? metadata.requestId : undefined;
  const httpStatusCode = typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined;
  const requestId = typeof id === "string" && /^[A-Za-z0-9-]{8,64}$/.test(id) ? id : undefined;
  return { name, message, httpStatusCode, requestId };
}

export function logRequestError(event: "api.unhandled" | "receipt.get", method: string | undefined, path: string, error: unknown) {
  console.error(event, { method, path, ...describe(error) });
}

// Solo los entornos de prueba de Amplify muestran la causa en la respuesta; producción nunca.
export function previewErrorDetail(error: unknown) {
  const environment = process.env.AMPLIFY_ENVIRONMENT_NAME ?? "";
  if (environment !== "preview" && !environment.startsWith("preview-")) return undefined;
  const key = process.env.AWS_BEARER_TOKEN_BEDROCK;
  const raw = error instanceof Error ? error.message : String(error);
  return {
    ...describe(error),
    rawMessage: (key ? raw.replaceAll(key, "[clave]") : raw).slice(0, 500),
    bedrockModel: process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || "predeterminado",
    bedrockRegion: process.env.BEDROCK_REGION || "sin configurar",
    bedrockKey: key ? "configurada" : "sin configurar",
  };
}
