import { afterEach, describe, expect, it, vi } from "vitest";

import { acquireOverlayLock, hasOpenOverlay } from "./overlay-lock";

describe("shared overlay lock", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("restores the original overflow if a breakpoint closes the drawer first", () => {
    const style = { overflow: "auto" };
    vi.stubGlobal("document", { body: { style }, querySelector: () => null });
    const drawer = acquireOverlayLock();
    const dialog = acquireOverlayLock();
    expect(style.overflow).toBe("hidden");
    expect(drawer.isTopmost()).toBe(false);
    expect(dialog.isTopmost()).toBe(true);
    drawer.release();
    drawer.release();
    expect(hasOpenOverlay()).toBe(true);
    expect(style.overflow).toBe("hidden");
    dialog.release();
    expect(style.overflow).toBe("auto");
    expect(hasOpenOverlay()).toBe(false);
  });

  it("consumes Escape once even when the next dialog opens while the key is held", () => {
    vi.stubGlobal("document", { body: { style: { overflow: "" } }, querySelector: () => null });
    const key = {
      key: "Escape",
      isComposing: false,
      repeat: false,
      defaultPrevented: false,
      preventDefault: vi.fn()
    };
    const first = acquireOverlayLock();
    expect(first.consumeEscape(key)).toBe(true);
    first.release();
    const next = acquireOverlayLock();
    try {
      expect(first.consumeEscape(key)).toBe(false);
      expect(next.consumeEscape({ ...key, defaultPrevented: true })).toBe(false);
      expect(next.consumeEscape({ ...key, isComposing: true })).toBe(false);
      expect(next.consumeEscape({ ...key, repeat: true })).toBe(false);
      expect(next.consumeEscape(key)).toBe(true);
    } finally {
      next.release();
    }
  });

  it("lets a native dialog handle its own Escape event", () => {
    const style = { overflow: "" };
    const querySelector = vi.fn().mockReturnValue({});
    vi.stubGlobal("document", { body: { style }, querySelector });
    const dialog = acquireOverlayLock();
    expect(dialog.isTopmost()).toBe(false);
    querySelector.mockReturnValue(null);
    expect(dialog.isTopmost()).toBe(true);
    dialog.release();
    expect(style.overflow).toBe("");
  });
});
