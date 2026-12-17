import { describe, expect, it } from "vitest";

import {
  applyPreviewColorScheme,
  applyPreviewColorSchemeIfCurrent,
  getAdminPreviewThemeRevealOrigin,
  resolvePreviewParentOrigin
} from "./admin-live-preview.client";
import { readFileSync } from "node:fs";

describe("resolvePreviewParentOrigin", () => {
  it("keeps a cross-origin Admin referrer", () => {
    expect(
      resolvePreviewParentOrigin("http://localhost:3001/pages/blocks", "http://localhost:3000")
    ).toBe("http://localhost:3001");
  });

  it("defers to the parent handshake after an iframe self-reload", () => {
    expect(
      resolvePreviewParentOrigin("http://localhost:3000/admin-preview", "http://localhost:3000")
    ).toBeNull();
    expect(resolvePreviewParentOrigin("", "http://localhost:3000")).toBeNull();
  });
});

describe("applyPreviewColorScheme", () => {
  it("applies the protected preview preference without persistence dependencies", () => {
    const root = { dataset: { publicColorScheme: "light" } };

    applyPreviewColorScheme(root, "system");

    expect(root.dataset.publicColorScheme).toBe("system");
  });

  it("prevents a stale deferred transition callback from overwriting the latest request", () => {
    const root = { dataset: { publicColorScheme: "light" } };
    let latestRequestedColorScheme: "dark" | "light" | null = "dark";
    const deferredDarkCommit = () =>
      applyPreviewColorSchemeIfCurrent(root, latestRequestedColorScheme, "dark");

    latestRequestedColorScheme = "light";
    expect(deferredDarkCommit()).toBe(false);
    expect(root.dataset.publicColorScheme).toBe("light");
    latestRequestedColorScheme = null;
    expect(deferredDarkCommit()).toBe(false);
    expect(root.dataset.publicColorScheme).toBe("light");
    latestRequestedColorScheme = "dark";
    expect(deferredDarkCommit()).toBe(true);
    expect(root.dataset.publicColorScheme).toBe("dark");
  });

  it("anchors the preview reveal at the logical toolbar edge without public persistence", () => {
    expect(getAdminPreviewThemeRevealOrigin("en", 1_000)).toEqual({ x: 984, y: 16 });
    expect(getAdminPreviewThemeRevealOrigin("ar", 1_000)).toEqual({ x: 16, y: 16 });

    const source = readFileSync(
      new URL("./admin-live-preview.client.tsx", import.meta.url),
      "utf8"
    );
    expect(source).toContain("startViewTransition");
    expect(source).toContain("preparePublicThemeReveal");
    expect(source).not.toContain("document.cookie");
    expect(
      source.indexOf("const activeTransition = activeThemeTransitionRef.current")
    ).toBeLessThan(source.indexOf("if (currentColorScheme === nextColorScheme) return"));
  });
});
