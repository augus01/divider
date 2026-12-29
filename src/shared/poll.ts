type PollResult = boolean | number;

export function pollFailure(error: { retryAfterMs?: number }) {
  return error.retryAfterMs ?? false;
}

export function poll(run: (signal: AbortSignal) => Promise<PollResult>, interval: number, immediate = true) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let queued = false;
  let delay = interval;
  let retryAt = 0;

  async function tick() {
    running = true;
    let result: PollResult = false;
    try { result = await run(controller.signal); } catch { /* la próxima consulta vuelve a intentar */ }
    running = false;
    if (controller.signal.aborted) return;
    delay = result === true ? interval : Math.min(delay * 2, 12_000);
    const retryAfter = typeof result === "number" ? result : 0;
    const wait = retryAfter > 0 ? Math.max(delay, retryAfter) : queued ? 0 : delay;
    retryAt = retryAfter > 0 ? Date.now() + wait : 0;
    timer = setTimeout(() => void tick(), wait);
    queued = false;
  }

  if (immediate) void tick();
  else timer = setTimeout(() => void tick(), interval);

  return {
    refresh: () => {
      if (controller.signal.aborted) return;
      if (Date.now() < retryAt) return;
      if (running) { queued = true; return; }
      clearTimeout(timer);
      void tick();
    },
    stop: () => {
      controller.abort();
      clearTimeout(timer);
    },
  };
}
