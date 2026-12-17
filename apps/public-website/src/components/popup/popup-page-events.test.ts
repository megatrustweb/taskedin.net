import { afterEach, describe, expect, it, vi } from "vitest";

import {
  installPopupSchedule,
  popupBlocked,
  popupTimerOrigin,
  whenPopupClear
} from "./popup-page-events";

function browser(readyState = "complete") {
  const events = new EventTarget();
  const requestAnimationFrame = vi.fn((callback: () => void) => setTimeout(callback, 16));
  vi.stubGlobal(
    "window",
    Object.assign(events, { requestAnimationFrame, cancelAnimationFrame: clearTimeout })
  );
  const document = Object.assign(new EventTarget(), {
    readyState,
    hidden: false,
    querySelector: vi.fn(),
    activeElement: {} as object,
    scrollingElement: { scrollTop: 400, clientHeight: 600, scrollHeight: 1400 }
  });
  vi.stubGlobal("document", document);
  vi.stubGlobal("HTMLElement", class {});
  vi.stubGlobal(
    "MutationObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  return { events, document, requestAnimationFrame };
}

describe("popup page lifecycle", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("accounts for late hydration only on the initial document", () => {
    vi.stubGlobal("performance", {
      now: () => 1700,
      getEntriesByType: () => [{ loadEventEnd: 1000 }]
    });
    expect(popupTimerOrigin(true)).toBe(1000);
    expect(popupTimerOrigin(false)).toBe(1700);
  });

  it("starts after load and clears timers and scroll frames when leaving", () => {
    vi.useFakeTimers();
    const { events, requestAnimationFrame } = browser("loading");
    const advance = vi.fn().mockReturnValue(4000);
    const dispose = vi.fn();
    const cancel = installPopupSchedule({ advance, dispose, hasScroll: true }, false);
    expect(advance).not.toHaveBeenCalled();
    events.dispatchEvent(new Event("load"));
    expect(advance).toHaveBeenCalledExactlyOnceWith("DELAY", 0);
    events.dispatchEvent(new Event("scroll"));
    events.dispatchEvent(new Event("resize"));
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(20);
    expect(advance).toHaveBeenLastCalledWith("SCROLL", 50);
    events.dispatchEvent(new Event("scroll"));
    cancel();
    events.dispatchEvent(new Event("load"));
    vi.advanceTimersByTime(5000);
    expect(dispose).toHaveBeenCalledOnce();
    expect(advance).toHaveBeenCalledTimes(2);
  });

  it("defers across field transitions and releases only after the form loses focus", () => {
    vi.useFakeTimers();
    const { document } = browser();
    const input = Object.assign(new HTMLElement(), { closest: () => null, matches: () => true });
    document.activeElement = input;
    const show = vi.fn();
    const cancel = whenPopupClear(show);
    document.dispatchEvent(new Event("focusout"));
    vi.advanceTimersByTime(20);
    expect(show).not.toHaveBeenCalled();
    document.activeElement = {};
    document.dispatchEvent(new Event("focusout"));
    vi.advanceTimersByTime(20);
    expect(show).toHaveBeenCalledOnce();
    cancel();
  });

  it.each([".contact-form:focus-within", '.contact-form[aria-busy="true"]'])(
    "protects the contact submit button and its async result via %s",
    (control) => {
      const { document } = browser();
      document.querySelector.mockImplementation((selector: string) => selector.includes(control));
      expect(popupBlocked()).toBe(true);
    }
  );

  it("allows replacement inside a campaign except while a lead is pending", () => {
    const { document } = browser();
    document.activeElement = Object.assign(new HTMLElement(), {
      closest: () => true,
      matches: () => true
    });
    expect(popupBlocked()).toBe(false);
    document.querySelector.mockImplementation((selector: string) =>
      selector.includes('button[type="submit"]:disabled')
    );
    expect(popupBlocked()).toBe(true);
  });
});
