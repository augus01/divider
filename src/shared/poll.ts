export function poll(run: (signal: AbortSignal) => Promise<boolean>, interval: number, immediate = true) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let queued = false;
  let delay = interval;

  async function tick() {
    running = true;
    let ok = false;
    try { ok = await run(controller.signal); } catch { /* la próxima consulta vuelve a intentar */ }
    running = false;
    if (controller.signal.aborted) return;
    delay = ok ? interval : Math.min(delay * 2, 12_000);
    timer = setTimeout(() => void tick(), queued ? 0 : delay);
    queued = false;
  }

  if (immediate) void tick();
  else timer = setTimeout(() => void tick(), interval);

  return {
    refresh: () => {
      if (controller.signal.aborted) return;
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
