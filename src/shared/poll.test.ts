import { afterEach, expect, it, vi } from "vitest";
import { poll, pollFailure } from "./poll";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

it("waits through Retry-After even when a refresh is requested, then resumes its regular interval", async () => {
  vi.useFakeTimers();
  const run = vi.fn().mockResolvedValueOnce(pollFailure({ retryAfterMs: 30_000 })).mockResolvedValue(true);
  const polling = poll(run, 4_000);
  polling.refresh();
  await vi.advanceTimersByTimeAsync(29_999);
  polling.refresh();
  expect(run).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(run).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(4_000);
  expect(run).toHaveBeenCalledTimes(3);
  polling.stop();
});

it("uses ordinary backoff when no Retry-After is provided and stops when cancelled", async () => {
  vi.useFakeTimers();
  const run = vi.fn().mockResolvedValue(pollFailure({}));
  const polling = poll(run, 4_000);
  await vi.advanceTimersByTimeAsync(7_999);
  expect(run).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(run).toHaveBeenCalledTimes(2);
  polling.stop();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(run).toHaveBeenCalledTimes(2);
});
