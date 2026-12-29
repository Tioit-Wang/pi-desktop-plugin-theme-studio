// Keep the last validated frame moving during continuous input. One validation
// in flight and one replaceable pending frame per canvas; no stale emissions
// after a switch, local (asset-free) update or disposal.
export function canvasStyleQueue<T, R>(validate: (value: T) => Promise<R>, paint: (result: R, value: T) => void,
  report: (error: unknown) => void) {
  let closed = false;
  let running = false;
  let pending: { value: T } | undefined;
  async function drain() {
    running = true;
    try {
      while (!closed && pending) {
        const { value } = pending;
        pending = undefined;
        try {
          const result = await validate(value);
          if (!closed) paint(result, value);
        } catch (error) {
          if (!closed && !pending) report(error);
        }
      }
    } finally { running = false; }
  }
  return {
    push(value: T) {
      if (closed) return;
      pending = { value };
      if (!running) void drain();
    },
    close() { closed = true; pending = undefined; },
  };
}
