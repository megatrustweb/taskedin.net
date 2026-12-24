import { afterEach, describe, expect, it, vi } from "vitest";

import { bindPlanDock } from "./plan-dock";

function browser({ targeted = false, intersection = true } = {}) {
  const events: string[] = [];
  const read = <T>(value: T) => {
    events.push("read");
    return value;
  };
  const style = () => {
    const values = new Map<string, string>();
    return {
      getPropertyValue: (name: string) => values.get(name) ?? "",
      setProperty(name: string, value: string) {
        events.push("write");
        values.set(name, value);
      },
      removeProperty: (name: string) => values.delete(name)
    };
  };
  const media = Object.assign(new EventTarget(), { matches: true });
  const view = Object.assign(new EventTarget(), { innerHeight: 800 });
  vi.stubGlobal("window", view);
  vi.stubGlobal("matchMedia", () => media);
  const frames = new Set<() => void>();
  vi.stubGlobal("requestAnimationFrame", (paint: () => void) => frames.add(paint).size);
  vi.stubGlobal("cancelAnimationFrame", () => frames.clear());
  vi.stubGlobal("getComputedStyle", () => read({ marginBlockEnd: "10px" }));
  vi.stubGlobal("document", {
    createRange: () => ({
      selectNodeContents: vi.fn(),
      getClientRects: () => read([{ width: 164.8 }, { width: 110 }])
    })
  });
  const title = Object.assign(new EventTarget(), {
    style: style(),
    previousElementSibling: { getBoundingClientRect: () => read({ bottom: 30 }) },
    getBoundingClientRect: () => read({ top: 64 })
  });
  Object.defineProperty(title, "offsetHeight", { get: () => read(80) });
  const header = { offsetHeight: 72, querySelector: () => ({ offsetHeight: 16 }) };
  const section = Object.assign(new EventTarget(), {
    matches: () => false,
    querySelector: () => (targeted ? title : null)
  });
  const root = {
    getBoundingClientRect: () => read({ top: 0 }),
    dataset: new Proxy<Record<string, string>>(
      {},
      {
        set(data, key, value) {
          events.push("write");
          return Reflect.set(data, key, value);
        }
      }
    ),
    style: style(),
    querySelector: () => title,
    closest: (selector: string) =>
      selector === ".home-section" ? section : { querySelector: () => header }
  };
  const observe = vi.fn();
  const disconnect = vi.fn();
  let resized: () => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = observe;
      disconnect = disconnect;
    }
  );
  const observers = new Map<unknown, (isIntersecting: boolean) => void>();
  vi.stubGlobal(
    "IntersectionObserver",
    intersection
      ? class {
          constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {}
          observe(target: unknown) {
            observers.set(target, (isIntersecting) => this.callback([{ isIntersecting }]));
          }
          disconnect = vi.fn();
        }
      : undefined
  );
  const stop = bindPlanDock({ closest: () => root } as unknown as HTMLElement);
  return {
    events,
    title,
    root,
    frames,
    view,
    section,
    observe,
    disconnect,
    stop,
    resized: () => resized(),
    approach: (near: boolean) => observers.get(section)!(near),
    visible: (visible: boolean) => observers.get(root)!(visible),
    compact(matches: boolean) {
      media.matches = matches;
      media.dispatchEvent(new Event("change"));
    }
  };
}

describe("compact Plan Offers dock", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps distant sections out of layout and reads all dimensions before changing styles", () => {
    const dock = browser();
    expect(dock.events).toEqual([]);
    dock.approach(false);
    dock.view.dispatchEvent(new Event("resize"));
    expect(dock.observe).not.toHaveBeenCalled();
    expect(dock.events).toEqual([]);
    dock.approach(true);
    expect(dock.events.slice(dock.events.indexOf("write"))).not.toContain("read");
    expect(dock.root.dataset.planDock).toBe("title");
    expect(dock.root.style.getPropertyValue("--plan-title-height")).toBe("80px");
    expect(dock.root.style.getPropertyValue("--plan-nav-height")).toBe("56px");
    expect(dock.title.style.getPropertyValue("--plan-ink-width")).toBe("197px");
    dock.events.length = 0;
    dock.resized();
    expect(dock.events).not.toContain("write");
    dock.visible(true);
    dock.view.dispatchEvent(new Event("scroll"));
    expect(dock.frames.size).toBe(1);
    for (const paint of dock.frames) paint();
    expect(dock.title.style.getPropertyValue("--plan-halo")).toBe("0.50");
    dock.stop?.();
  });

  it("suspends far-away resize work and recalculates after a jump or zoom", () => {
    const dock = browser();
    dock.approach(true);
    dock.visible(true);
    dock.approach(false);
    expect(dock.disconnect).toHaveBeenCalled();
    expect(dock.frames.size).toBe(0);
    dock.events.length = 0;
    dock.view.innerHeight = 200;
    dock.resized();
    dock.view.dispatchEvent(new Event("resize"));
    expect(dock.events).toEqual([]);
    dock.approach(true);
    expect(dock.root.dataset.planDock).toBe("billing");
    expect(dock.root.style.getPropertyValue("--plan-title-height")).toBe("0px");
    dock.compact(false);
    expect(dock.root.dataset.planDock).toBeUndefined();
    expect(dock.title.style.getPropertyValue("--plan-ink-width")).toBe("");
    dock.approach(true);
    expect(dock.root.dataset.planDock).toBeUndefined();
    dock.compact(true);
    dock.section.dispatchEvent(new Event("focusin"));
    expect(dock.root.dataset.planDock).toBe("billing");
    dock.stop?.();
    dock.approach(true);
    dock.resized();
    dock.section.dispatchEvent(new Event("focusin"));
    expect(dock.root.dataset.planDock).toBeUndefined();
  });

  it.each([{ targeted: true }, { intersection: false }])(
    "keeps the original eager fallback for %o",
    (options) => {
      const dock = browser(options);
      expect(dock.root.dataset.planDock).toBe("title");
      dock.stop?.();
      expect(dock.frames.size).toBe(0);
    }
  );
});
