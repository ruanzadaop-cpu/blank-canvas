/** Authenticated, read-only refreshes; no provider calls or payment mutations. */
export function startPaymentListSync(
  read: () => Promise<void>,
  intervalMs: number,
  events: EventTarget,
  isVisible: () => boolean,
  automatic = true,
) {
  let stopped = false;
  let running = false;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const refresh = async () => {
    if (stopped) return;
    if (running) { again = true; return; }
    if (timer !== undefined) clearTimeout(timer);
    running = true;
    try { await read(); }
    catch { /* The next refresh recovers temporary failures. */ }
    finally {
      running = false;
      if (!stopped && automatic) {
        if (again) { again = false; void refresh(); }
        else timer = setTimeout(() => { if (isVisible()) void refresh(); }, intervalMs);
      }
    }
  };
  const resume = () => { if (isVisible()) void refresh(); };
  if (automatic) {
    for (const event of ["focus", "online", "visibilitychange"]) events.addEventListener(event, resume);
  }
  void refresh();

  return {
    refresh,
    stop: () => {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      for (const event of ["focus", "online", "visibilitychange"]) events.removeEventListener(event, resume);
    },
  };
}