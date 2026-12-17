import { afterEach, describe, expect, it, vi } from "vitest";
import { canWaitForApproach, createApproachGate } from "./island-approach";
import { createRouteClientIsland } from "./route-client-island";

const loaded = async () => undefined;

function browser() {
  const shell = {};
  const observe = vi.fn();
  const disconnect = vi.fn();
  let notify: (entries: { isIntersecting: boolean }[]) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof notify) {
        notify = callback;
      }
      observe = observe;
      disconnect = disconnect;
    }
  );
  const querySelector = vi.fn((selector: string) => (selector.startsWith(".site") ? shell : null));
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), {
      querySelector,
      querySelectorAll: () => [{ closest: () => shell }]
    })
  );
  const view = Object.assign(new EventTarget(), { location: { hash: "" } });
  Object.defineProperty(view, "scrollY", {
    get() {
      throw new Error("Reading the scroll offset during hydration can force layout");
    }
  });
  vi.stubGlobal("window", view);
  return {
    disconnect,
    enter: (isIntersecting: boolean) => notify([{ isIntersecting }]),
    observe,
    querySelector,
    shell,
    view
  };
}

describe("Home island approach", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("avoids layout reads and keeps fragments, editor and unsupported browsers eager", () => {
    const { querySelector, view } = browser();
    expect(canWaitForApproach()).toBe(true);
    view.location.hash = "#cards";
    expect(canWaitForApproach()).toBe(false);
    view.location.hash = "";
    querySelector.mockReturnValueOnce({});
    expect(canWaitForApproach()).toBe(false);
    vi.stubGlobal("IntersectionObserver", undefined);
    expect(canWaitForApproach()).toBe(false);
  });

  it("waits for a section shell to approach and removes the input listeners", async () => {
    const { disconnect, enter, observe, shell, view } = browser();
    const gate = createApproachGate(".carousel", async () => undefined);
    const load = vi.fn();
    const loaded = gate.ready.then(load);
    gate.observe();
    expect(observe).toHaveBeenCalledWith(shell);
    enter(false);
    await Promise.resolve();
    expect(load).not.toHaveBeenCalled();
    enter(true);
    await loaded;
    view.dispatchEvent(new Event("keydown"));
    expect(disconnect).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledOnce();
  });

  it("stops waiting if React replaces unhydrated markup before the observer fires", async () => {
    const { disconnect, observe } = browser();
    const gate = createApproachGate(".carousel", loaded);
    gate.observe();
    gate.activate();
    await gate.ready;
    gate.observe();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(observe).toHaveBeenCalledOnce();
  });

  it.each(["keydown", "pointerdown", "wheel", "hashchange"])(
    "starts on %s and releases detached observers",
    async (type) => {
      const { disconnect, view } = browser();
      const gate = createApproachGate(".carousel", loaded);
      gate.observe()?.();
      view.dispatchEvent(new Event(type));
      expect(disconnect).toHaveBeenCalledOnce();
      gate.observe();
      view.dispatchEvent(new Event(type));
      await gate.ready;
      expect(disconnect).toHaveBeenCalledTimes(2);
    }
  );

  it.each(["online", "keydown", "pointerdown"])(
    "preserves SSR after both imports fail and retries only on %s or fresh intent",
    async (type) => {
      const { disconnect, enter, view, querySelector } = browser();
      querySelector.mockReturnValueOnce({});
      const load = vi
        .fn(async () => () => null)
        .mockRejectedValueOnce(new Error("offline"))
        .mockRejectedValueOnce(new Error("offline"));
      const island = createRouteClientIsland(load, {
        initialMarker: ".carousel",
        hydration: "on-approach"
      });
      const gate = createApproachGate(".carousel", island.preload);
      const hydrate = vi.fn();
      const complete = gate.ready.then(hydrate);
      gate.observe();
      enter(true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      enter(true);
      view.dispatchEvent(new Event("wheel"));
      expect(load).toHaveBeenCalledTimes(2);
      expect(hydrate).not.toHaveBeenCalled();
      expect(disconnect).not.toHaveBeenCalled();
      view.dispatchEvent(new Event(type));
      view.dispatchEvent(new Event(type));
      await complete;
      expect(load).toHaveBeenCalledTimes(3);
      expect(hydrate).toHaveBeenCalledOnce();
      expect(disconnect).toHaveBeenCalledOnce();
    }
  );
});
