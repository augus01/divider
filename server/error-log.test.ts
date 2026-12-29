import { afterEach, expect, it, vi } from "vitest";
import { BedrockError, logRequestError } from "./error-log.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it.each([
  ["ValidationException", 400, "The request's tool schema is invalid."],
  ["AccessDeniedException", 403, "This role is not authorized to perform bedrock:InvokeModel."],
])("preserves the reason for %s only in runtime logs", (name, status, reason) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("AWS_BEARER_TOKEN_BEDROCK", "known-test-secret");
  const arn = "arn:aws:bedrock:us-east-1:000000000000:inference-profile/us.amazon.nova-pro-v1:0";
  const cause = Object.assign(new Error(
    reason + " known-test-secret https://example.test?token=query-secret; Authorization: Bearer header-secret;" +
    " image: " + "a".repeat(48) + "; Cookie: session-secret; second-cookie=more-secret",
  ), { name, $metadata: { httpStatusCode: status, requestId: "aws-request-123" } });
  const detail = logRequestError("api.unhandled", "POST", "/api/receipts/:billId/:slot/:photoId/parse",
    new BedrockError(arn, "us-east-1", cause));
  expect(log).toHaveBeenCalledWith("api.unhandled", expect.objectContaining({
    name, httpStatusCode: status, requestId: "aws-request-123", modelId: arn, region: "us-east-1",
    message: expect.stringContaining(reason),
  }));
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/test-secret|query-secret|header-secret|session-secret|more-secret|a{48}/);
  expect(detail.message).not.toContain(reason);
});

it("bounds long diagnostics and safely handles empty AWS messages", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const report = (message: string) => logRequestError("api.unhandled", "POST", "/api/receipts/*",
    new BedrockError("us.amazon.nova-pro-v1:0", "us-east-1", Object.assign(new Error(message), {
      name: "ValidationException", $metadata: { httpStatusCode: 400 },
    })));
  report("tool schema error ".repeat(25));
  report("");
  expect(log.mock.calls[0][1].message).toHaveLength(300);
  expect(log.mock.calls[1][1].message).toBe("Unrecognized error message omitted");
});
