import { afterEach, describe, expect, it, vi } from "vitest";

import {
  carouselDeckCopies,
  carouselVisibleSlots,
  connectCarouselRail,
  lastFiniteSlide,
  magneticSlide
} from "./carousel-rail";

function createRail(direction: "ltr" | "rtl", nativeEnd = true, centered = false) {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    cancelAnimationFrame: clearTimeout,
    clearTimeout,
    getComputedStyle: () => ({ getPropertyValue: () => "14px" }),
    requestAnimationFrame: (callback: () => void) => setTimeout(callback, 16),
    setTimeout
  });
  const sign = direction === "rtl" ? -1 : 1;
  let scrollLeft = 0;
  const slideReads = vi.fn((index: number) => {
    const start = sign * (14 + index * 300) - scrollLeft;
    return { left: start, right: start + 280, width: 280 };
  });
  const slides = Array.from({ length: 9 }, (_, index) => ({
    getBoundingClientRect: () => slideReads(index)
  }));
  const scrollTo = vi.fn(({ left }: ScrollToOptions) => {
    scrollLeft = left ?? 0;
  });
  const events = new EventTarget();
  const rail = Object.assign(events, {
    ...(nativeEnd ? { onscrollend: null } : {}),
    children: Object.assign(slides, { item: (index: number) => slides[index] }),
    clientWidth: 280,
    getBoundingClientRect: () => ({ left: 0, right: 280, width: 280 }),
    scrollTo
  });
  Object.defineProperty(rail, "scrollLeft", { get: () => scrollLeft });
  const onSettle = vi.fn();
  const onDragIndex = vi.fn();
  const isDragging = vi.fn(() => false);
  const controller = connectCarouselRail(rail as unknown as HTMLElement, {
    centered,
    count: 3,
    direction,
    initialIndex: 0,
    isDragging,
    onDragIndex,
    loop: true,
    onManualScroll: vi.fn(),
    onSettle
  });
  return { controller, events, onSettle, scrollTo, slideReads, onDragIndex, isDragging };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("carousel rail", () => {
  it("supplies enough continuation cards for wide screens and short decks", () => {
    const slots = carouselVisibleSlots(1280, 360, 28);
    expect(carouselDeckCopies(3, slots, true)).toEqual([0, 1, 2, 3]);
    expect(carouselDeckCopies(8, slots, true)).toEqual([0, 1, 2]);
    expect(carouselDeckCopies(1, slots, true)).toEqual([1]);
    expect(carouselDeckCopies(3, slots, false)).toEqual([1]);
    expect(lastFiniteSlide(3, slots)).toBe(0);
    expect(lastFiniteSlide(8, slots)).toBe(5);
  });

  it.each(["ltr", "rtl"] as const)("settles %s once at the seam without polling", (direction) => {
    const { controller, events, onSettle, scrollTo, slideReads } = createRail(direction);
    const sign = direction === "rtl" ? -1 : 1;
    expect(controller.index).toBe(3);
    controller.navigate(6, "smooth", "autoplay");
    expect(scrollTo).toHaveBeenLastCalledWith({ behavior: "smooth", left: sign * 1800 });
    slideReads.mockClear();
    for (let i = 0; i < 20; i += 1) {
      events.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(16);
    }
    expect(slideReads).not.toHaveBeenCalled();
    expect(onSettle).not.toHaveBeenCalled();
    events.dispatchEvent(new Event("scrollend"));
    expect(onSettle).toHaveBeenCalledWith(0, "autoplay");
    expect(controller.index).toBe(6);
    vi.advanceTimersByTime(16);
    expect(scrollTo).toHaveBeenLastCalledWith({ behavior: "instant", left: sign * 900 });
    expect(controller.index).toBe(3);
    controller.disconnect();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["ltr", "rtl"] as const)(
    "attracts a held %s card and centers the closest slide on mouse release",
    (direction) => {
      const { controller, onDragIndex, isDragging, scrollTo, slideReads, events, onSettle } =
        createRail(direction, true, true);
      const sign = direction === "rtl" ? -1 : 1;
      isDragging.mockReturnValue(true);
      controller.beginManualScroll();
      slideReads.mockClear();
      const left = controller.dragTo(sign * 1174, "smooth");
      expect(Math.abs(left - sign * 1214)).toBeLessThan(40);
      expect(onDragIndex).toHaveBeenCalledExactlyOnceWith(1);
      controller.dragTo(sign * 1164, "smooth");
      expect(slideReads).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(120);
      expect(scrollTo).toHaveBeenLastCalledWith({ behavior: "smooth", left: sign * 1214 });
      expect(Math.abs(controller.dragTo(sign * 1166, "smooth") - sign * 1214)).toBeLessThan(1);
      controller.dragTo(sign * 965, "instant");
      isDragging.mockReturnValue(false);
      controller.finishDrag("instant");
      expect(scrollTo).toHaveBeenLastCalledWith({ behavior: "instant", left: sign * 914 });
      events.dispatchEvent(new Event("scrollend"));
      expect(onSettle).toHaveBeenCalledWith(0, "manual");
      controller.disconnect();
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it("keeps edge carousels under the pointer and bounds finite centered targets", () => {
    const { controller } = createRail("ltr");
    expect(controller.dragTo(123, "smooth")).toBe(123);
    expect(magneticSlide(-100, 0, 100, 3).index).toBe(0);
    expect(magneticSlide(530, 0, 100, 3).index).toBe(3);
    expect(magneticSlide(49, 0, 100, 3).index).toBe(0);
    expect(magneticSlide(51, 0, 100, 3).index).toBe(1);
    controller.disconnect();
  });

  it("cancels a stale recenter on rapid reversal and releases listeners", () => {
    const { controller, events, scrollTo, onSettle } = createRail("ltr");
    controller.navigate(2, "smooth", "manual");
    events.dispatchEvent(new Event("scrollend"));
    controller.navigate(3, "smooth", "manual");
    vi.advanceTimersByTime(16);
    expect(scrollTo).toHaveBeenLastCalledWith({ behavior: "smooth", left: 900 });
    controller.disconnect();
    events.dispatchEvent(new Event("scrollend"));
    vi.runAllTimers();
    expect(onSettle).toHaveBeenCalledTimes(1);
  });

  it("debounces the last native scroll on browsers without scrollend", () => {
    const { controller, events, onSettle } = createRail("ltr", false);
    controller.beginManualScroll();
    for (let i = 0; i < 5; i += 1) {
      events.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(100);
    }
    expect(onSettle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(onSettle).toHaveBeenCalledExactlyOnceWith(0, "manual");
    controller.disconnect();
  });
});
