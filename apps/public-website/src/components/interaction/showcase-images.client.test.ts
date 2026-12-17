import { afterEach, describe, expect, it, vi } from "vitest";

import { observeShowcaseImages, showcaseImageWindow } from "./showcase-images.client";

afterEach(() => vi.unstubAllGlobals());

function slide(index: number, copy = 1) {
  const state: DOMStringMap = {};
  const image = Object.assign(new EventTarget(), {
    complete: false,
    loading: "lazy",
    naturalWidth: 0,
    parentElement: { dataset: state }
  });
  const element = {
    getAttribute: (key: string) => String(key === "data-carousel-copy" ? copy : index),
    querySelector: (selector: string) =>
      selector === ".home-card__media .cms-media > img" ? image : null
  };
  return { element, image, state };
}

function mount(slides: ReturnType<typeof slide>[]) {
  const disconnect = vi.fn();
  let intersect: (entries: { target: object; isIntersecting: boolean }[]) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof intersect) {
        intersect = callback;
      }
      disconnect = disconnect;
      observe = vi.fn();
    }
  );
  const rail = { children: slides.map((item) => item.element) };
  const dispose = observeShowcaseImages(rail as unknown as HTMLElement, true);
  return {
    disconnect,
    dispose,
    approach: (index: number, isIntersecting = true) =>
      intersect([{ target: slides[index]!.element, isIntersecting }])
  };
}

describe("showcase image lookahead", () => {
  it("wraps the next two cards only for a loop and never repeats a short rail", () => {
    expect(showcaseImageWindow(3, 5, false)).toEqual([3, 4]);
    expect(showcaseImageWindow(4, 5, true)).toEqual([4, 0, 1]);
    expect(showcaseImageWindow(1, 2, true)).toEqual([1, 0]);
    expect(showcaseImageWindow(0, 0, true)).toEqual([]);
  });

  it("warms the visible edge and two originals without eagerly loading all loop copies", () => {
    const slides = [slide(4, 0), slide(0), slide(1), slide(2), slide(3), slide(4), slide(0, 2)];
    const { approach, disconnect, dispose } = mount(slides);
    const warm = () => slides.flatMap(({ image }, i) => (image.loading === "eager" ? [i] : []));
    approach(1, false);
    expect(warm()).toEqual([]);
    approach(1);
    expect(warm()).toEqual([1, 2, 3]);
    approach(2);
    expect(warm()).toEqual([1, 2, 3, 4]);
    approach(0);
    expect(warm()).toEqual([0, 1, 2, 3, 4, 5]);
    dispose();
    expect(disconnect).toHaveBeenCalledOnce();
    approach(6);
    expect(slides[6]!.image.loading).toBe("lazy");
  });

  it("distinguishes cached, loading and failed media and ignores late events on unmount", () => {
    const cached = slide(0);
    const pending = slide(1);
    const failed = slide(2);
    Object.assign(cached.image, { complete: true, naturalWidth: 540 });
    failed.image.complete = true;
    const { approach, dispose } = mount([cached, pending, failed]);
    approach(0);
    expect(cached.state.imageState).toBe("ready");
    expect(failed.state.imageState).toBeUndefined();
    expect(pending.state.imageState).toBe("loading");
    pending.image.dispatchEvent(new Event("load"));
    expect(pending.state.imageState).toBe("ready");
    pending.image.dispatchEvent(new Event("error"));
    expect(pending.state.imageState).toBeUndefined();
    dispose();
    pending.image.dispatchEvent(new Event("load"));
    expect(pending.state.imageState).toBeUndefined();
  });
});
