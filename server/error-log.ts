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

export class BedrockError extends Error {
  readonly modelId: string;
  readonly region: string;

  constructor(modelId: string, region: string, cause: unknown) {
    super("Bedrock Converse failed", { cause });
    this.modelId = modelId;
    this.region = region;
  }
}

function sanitizeAwsMessage(raw: string) {
  let message = raw;
  for (const key of ["AWS_BEARER_TOKEN_BEDROCK", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY",
    "AWS_SESSION_TOKEN", "AMPLIFY_BACKEND_PUBLISHABLE_KEY"]) {
    const secret = process.env[key];
    if (secret) message = message.replaceAll(secret, "[REDACTED]");
  }
  return message
    .replace(/\b(?:set-cookie|cookie)["']?\s*[:=]\s*[^\r\n]*/gi, "Cookie: [REDACTED]")
    .replace(/\b(?:Bearer|Basic)\s+[^\s,;'"<>]+/gi, "[REDACTED]")
    .replace(/\bamplifygen3\.session_token\s*=\s*[^\s,;'"<>]+/gi, "amplifygen3.session_token=[REDACTED]")
    .replace(/\b(?:access[_ -]?key(?:[_ -]?id)?|api[_ -]?key|secret(?:[_ -]?access[_ -]?key)?|(?:session[_ -]?)?token|password|(?:x-amz-)?(?:credential|signature))\b["']?\s*[:=]\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;]+)/gi, "[REDACTED]")
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED]")
    .replace(/data:[\w+./-]+;base64,[A-Za-z0-9+/=_-]+|[A-Za-z0-9+/_-]{32,}={0,2}/gi, "[REDACTED]")
    .replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim().slice(0, 300);
}

export function logRequestError(event: "api.unhandled" | "receipt.get" | "receipt.photo", method: string | undefined, path: string, error: unknown) {
  const bedrock = error instanceof BedrockError ? error : undefined;
  if (bedrock) error = bedrock.cause;
  const name = error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name) ? error.name : "UnknownError";
  const rawMessage = error instanceof Error ? error.message : "";
  const message = safeMessages.map((pattern) => rawMessage.match(pattern)?.[0]).find(Boolean) ?? "Unrecognized error message omitted";
  const metadata = error instanceof Error && "$metadata" in error ? error.$metadata : undefined;
  const status = metadata && typeof metadata === "object" && "httpStatusCode" in metadata ? metadata.httpStatusCode : undefined;
  const id = metadata && typeof metadata === "object" && "requestId" in metadata ? metadata.requestId : undefined;
  const httpStatusCode = typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined;
  const requestId = typeof id === "string" && /^[A-Za-z0-9-]{8,64}$/.test(id) ? id : undefined;

  const detail = { method, path, name, message, httpStatusCode, requestId };
  const awsDiagnostic = bedrock && (
    (name === "ValidationException" && httpStatusCode === 400) ||
    (name === "AccessDeniedException" && httpStatusCode === 403)
  ) ? sanitizeAwsMessage(rawMessage) : "";
  const context = bedrock ? {
    modelId: /^(?:arn:aws[a-z-]*:bedrock:[a-z0-9-]*:\d{0,12}:(?:foundation-model|inference-profile|application-inference-profile)\/[a-zA-Z0-9._:-]+|[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127})$/.test(bedrock.modelId) && bedrock.modelId.length <= 256
      ? bedrock.modelId : undefined,
    region: /^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(bedrock.region) ? bedrock.region : undefined,
  } : {};
  console.error(event, { ...detail, ...context, message: awsDiagnostic || message });
  return detail;
}
