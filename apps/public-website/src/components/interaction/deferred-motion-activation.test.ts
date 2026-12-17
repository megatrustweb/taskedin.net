import { describe, expect, it, vi } from "vitest";
import { createDeferredMotionActivation } from "./deferred-motion-activation";
describe("viewport-owned motion module activation", () => {
  it("does no work before activation, loads once and disposes the mounted engine", async () => {
    const cleanup = vi.fn(),
      load = vi.fn(async () => ({ engine: true })),
      mount = vi.fn(() => cleanup);
    const activation = createDeferredMotionActivation({ load, mount, unavailable: vi.fn() });
    expect(load).not.toHaveBeenCalled();
    activation.activate();
    activation.activate();
    await Promise.resolve();
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledTimes(1);
    activation.dispose();
    activation.dispose();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
  it("does not mount or report a late module result after navigation/unmount", async () => {
    let resolve!: (value: number) => void;
    const mount = vi.fn(() => () => {}),
      unavailable = vi.fn();
    const activation = createDeferredMotionActivation({
      load: () =>
        new Promise<number>((accept) => {
          resolve = accept;
        }),
      mount,
      unavailable
    });
    activation.activate();
    activation.dispose();
    resolve(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(mount).not.toHaveBeenCalled();
    expect(unavailable).not.toHaveBeenCalled();
  });
  it("keeps a static fallback on load failure and cannot activate after disposal", async () => {
    const unavailable = vi.fn(),
      load = vi.fn(async () => {
        throw new Error("offline");
      });
    const activation = createDeferredMotionActivation({ load, mount: () => () => {}, unavailable });
    activation.activate();
    await Promise.resolve();
    await Promise.resolve();
    expect(unavailable).toHaveBeenCalledTimes(1);
    activation.dispose();
    activation.activate();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
