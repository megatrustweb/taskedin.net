import { afterEach, describe, expect, it, vi } from "vitest";
import { deferCanvas } from "./defer-canvas";

describe("Optional canvas runtimes", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("never starts a late canvas after scrolling away or disabling motion", async () => {
    vi.stubGlobal("window", new EventTarget());
    const mount = vi.fn();
    const stop = deferCanvas(async () => "ready", mount);
    stop();
    await Promise.resolve();
    expect(mount).not.toHaveBeenCalled();
  });

  it("recovers a failed import on reconnect and stops the running canvas", async () => {
    vi.stubGlobal("window", new EventTarget());
    const load = vi.fn(async () => "ready").mockRejectedValueOnce(new Error("offline"));
    const cleanup = vi.fn();
    const mount = vi.fn(() => cleanup);
    const stop = deferCanvas(load, mount);
    await Promise.resolve();
    expect(mount).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(mount).toHaveBeenCalledWith("ready"));
    stop();
    window.dispatchEvent(new Event("online"));
    expect(load).toHaveBeenCalledTimes(2);
    expect(cleanup).toHaveBeenCalledOnce();
  });
});
