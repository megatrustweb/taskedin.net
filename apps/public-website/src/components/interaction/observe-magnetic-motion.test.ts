import { afterEach, describe, expect, it, vi } from "vitest";
import { observeMagneticMotion } from "./observe-magnetic-motion";

const imported = vi.hoisted(() => vi.fn());
vi.mock("./magnetic-effects", () => {
  imported();
  return { bindAction: vi.fn(), bindPhone: vi.fn(), bindDecoration: vi.fn() };
});

function media(matches: boolean) {
  const query = Object.assign(new EventTarget(), { matches });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("matchMedia", (condition: string) => {
    expect(condition).toContain("(pointer: fine)");
    expect(condition).toContain("(hover: hover)");
    expect(condition).toContain("(prefers-reduced-motion: no-preference)");
    return query;
  });
  return (matches: boolean) => {
    query.matches = matches;
    query.dispatchEvent(new Event("change"));
  };
}

describe("magnetic pointer capability", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("skips the chunk on touch, starts once and cleans up across capability changes", async () => {
    const change = media(false);
    const stop = vi.fn();
    const start = vi.fn(() => stop);
    const dispose = observeMagneticMotion(start);
    await vi.dynamicImportSettled();
    expect(imported).not.toHaveBeenCalled();
    change(true);
    change(false);
    change(true);
    await vi.dynamicImportSettled();
    expect(start).toHaveBeenCalledTimes(1);
    change(false);
    expect(stop).toHaveBeenCalledTimes(1);
    change(true);
    await vi.dynamicImportSettled();
    expect(start).toHaveBeenCalledTimes(2);
    dispose();
    expect(stop).toHaveBeenCalledTimes(2);
    change(true);
    await vi.dynamicImportSettled();
    expect(start).toHaveBeenCalledTimes(2);
  });

  it("never activates a late import after navigation or a motion preference change", async () => {
    const change = media(true);
    const start = vi.fn(() => vi.fn());
    const first = observeMagneticMotion(start);
    first();
    const second = observeMagneticMotion(start);
    change(false);
    await vi.dynamicImportSettled();
    expect(start).not.toHaveBeenCalled();
    second();
  });
});
