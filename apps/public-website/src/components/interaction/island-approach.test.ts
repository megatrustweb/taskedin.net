import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canWaitForApproach,
  createApproachGate,
  resumePublicIslandsForNavigation
} from "./island-approach";
import { createRouteClientIsland } from "./route-client-island";

const loaded = async () => undefined;

function browser() {
  const shell = {};
  const observe = vi.fn();
  const disconnect = vi.fn();
  const margins: (string | undefined)[] = [];
  let notify: (entries: { isIntersecting: boolean }[]) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof notify, options?: IntersectionObserverInit) {
        margins.push(options?.rootMargin);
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
    margins,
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

  it("reserves early loading for content and lets decorations wait for their paint area", () => {
    const { margins } = browser();
    const margin = vi.fn(() => "-112px 0px");
    const artwork = createApproachGate(".artwork", loaded, margin);
    expect(margin).not.toHaveBeenCalled();
    const stopArtwork = artwork.observe();
    const stopContent = createApproachGate(".carousel", loaded).observe();
    expect(margins).toEqual(["-112px 0px", "640px 0px"]);
    stopArtwork?.();
    stopContent?.();
  });

  it("warms footer-only stars once on inner pages without delaying ordinary content", async () => {
    const { querySelector, observe, enter, margins, view } = browser();
    const footer = { matches: (selector: string) => selector === ".shell-footer" };
    querySelector.mockImplementation((selector) => (selector === ".site-main" ? footer : null));
    const closest = vi.fn(() => footer);
    Object.assign(document, { querySelectorAll: () => [{ closest }, { closest }] });
    expect(canWaitForApproach()).toBe(false);
    const load = vi.fn(loaded);
    const gate = createApproachGate(
      "[data-stellar-background]",
      load,
      () => "-112px 0px",
      "public"
    );
    gate.observe();
    expect(closest).toHaveBeenCalledWith(".section-shell, .shell-footer");
    expect(observe).toHaveBeenCalledExactlyOnceWith(footer);
    expect(margins).toEqual(["640px 0px"]);
    enter(false);
    expect(load).not.toHaveBeenCalled();
    enter(true);
    await gate.ready;
    expect(load).toHaveBeenCalledOnce();
    view.location.hash = "#footer";
    expect(canWaitForApproach("public")).toBe(false);
    view.location.hash = "";
    querySelector.mockReturnValueOnce({});
    expect(canWaitForApproach("public")).toBe(false);
  });

  it.each(["query", "history"])(
    "resumes only attached public islands for %s navigation",
    async (mode) => {
      const { shell, view } = browser();
      Object.assign(shell, { matches: () => true });
      const footer = vi.fn(loaded);
      const removed = vi.fn(loaded);
      const carousel = vi.fn(loaded);
      const gate = createApproachGate(".stars", footer, undefined, "public");
      gate.observe();
      createApproachGate(".gone", removed, undefined, "public").observe()?.();
      const stopCarousel = createApproachGate(".carousel", carousel).observe();
      const navigate = () => {
        if (mode === "query") resumePublicIslandsForNavigation();
        else view.dispatchEvent(new Event("popstate"));
      };
      expect(footer).not.toHaveBeenCalled();
      navigate();
      navigate();
      await gate.ready;
      navigate();
      expect(footer).toHaveBeenCalledOnce();
      expect(removed).not.toHaveBeenCalled();
      expect(carousel).not.toHaveBeenCalled();
      stopCarousel?.();
    }
  );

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

  it.each(["wheel", "pointerdown", "keydown"])(
    "ignores %s inside unrelated dialogs and hydrates only the targeted island",
    async (type) => {
      const { view } = browser();
      class ElementStub {
        readonly selector: string;
        constructor(selector: string) {
          this.selector = selector;
        }
        closest(marker: string) {
          return marker === this.selector ? this : null;
        }
      }
      vi.stubGlobal("Element", ElementStub);
      const gesture = (selector: string) => {
        const event = new Event(type);
        Object.defineProperty(event, "target", { value: new ElementStub(selector) });
        view.dispatchEvent(event);
      };
      const loadTabs = vi.fn(loaded);
      const loadWheel = vi.fn(loaded);
      const tabs = createApproachGate(".home-tabs", loadTabs);
      const wheel = createApproachGate(".features-wheel-layout", loadWheel);
      tabs.observe();
      const stop = wheel.observe();
      gesture(".promotional-popup__dialog");
      expect(loadTabs).not.toHaveBeenCalled();
      expect(loadWheel).not.toHaveBeenCalled();
      gesture(".home-tabs");
      await tabs.ready;
      expect(loadTabs).toHaveBeenCalledOnce();
      expect(loadWheel).not.toHaveBeenCalled();
      stop?.();
    }
  );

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
