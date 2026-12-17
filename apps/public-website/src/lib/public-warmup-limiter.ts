let active = 0;
const waiting: Array<() => void> = [];

export async function withPublicWarmupSlot<Result>(
  signal: AbortSignal,
  run: () => Promise<Result>
): Promise<Result> {
  await new Promise<void>((accept, reject) => {
    const cancel = () => {
      const index = waiting.indexOf(start);
      if (index >= 0) waiting.splice(index, 1);
      reject(new DOMException("Warmup aborted", "AbortError"));
    };
    const start = () => {
      signal.removeEventListener("abort", cancel);
      active++;
      accept();
    };
    if (signal.aborted) {
      cancel();
      return;
    }
    if (active < 2) start();
    else {
      waiting.push(start);
      signal.addEventListener("abort", cancel, { once: true });
    }
  });
  try {
    return await run();
  } finally {
    active--;
    waiting.shift()?.();
  }
}
