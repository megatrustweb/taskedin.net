import { describe, expect, it } from "vitest";

import {
  closeDeepestOpenBranch,
  DESKTOP_NAVIGATION_MEDIA_QUERY,
  groupActivationRenderedOpen,
  navigationActivationShouldClose,
  navigationActivationKeepsPageOpen,
  nextGroupActivation
} from "./site-navigation.client";

describe("navigation window contract", () => {
  it("switches to desktop navigation at the expanded Material window", () => {
    expect(DESKTOP_NAVIGATION_MEDIA_QUERY).toBe("(min-width: 840px)");
  });
});

describe("desktop group activation", () => {
  it("keeps the first click open when focus already queued the same group open", () => {
    const focusQueuedState = new Set(["features"]);
    const renderedOpen = groupActivationRenderedOpen(false, true);

    const next = nextGroupActivation(focusQueuedState, ["features", "reports"], renderedOpen);

    expect(renderedOpen).toBe(false);
    expect([...next]).toEqual(["features"]);
  });

  it("uses current rendered state for keyboard activation without a pointer snapshot", () => {
    expect(groupActivationRenderedOpen(null, true)).toBe(true);
  });

  it("lets a subsequent click close the rendered-open branch and its descendants", () => {
    const next = nextGroupActivation(
      new Set(["features", "reports", "other"]),
      ["features", "reports"],
      true
    );

    expect([...next]).toEqual(["other"]);
  });
});

describe("desktop Escape state", () => {
  it("closes only the deepest current branch so its visible trigger can receive focus", () => {
    const branches = {
      features: ["features", "reports", "live"],
      live: ["live"],
      reports: ["reports", "live"]
    };

    const first = closeDeepestOpenBranch(
      new Set(["features", "reports"]),
      ["features", "reports"],
      branches
    );

    expect(first.closedId).toBe("reports");
    expect([...first.openIds]).toEqual(["features"]);
    expect(first.openOrder).toEqual(["features"]);

    const second = closeDeepestOpenBranch(first.openIds, first.openOrder, branches);
    expect(second.closedId).toBe("features");
    expect([...second.openIds]).toEqual([]);
    expect(second.openOrder).toEqual([]);
  });
});

describe("route-selection focus disposition", () => {
  const currentHref = "https://taskedin.example/en/pricing?plan=team#overview";

  it("does not restore focus for an ordinary same-tab primary activation", () => {
    expect(
      navigationActivationKeepsPageOpen({
        button: 0,
        currentHref,
        href: "https://taskedin.example/en/features",
        target: "_self"
      })
    ).toBe(false);
  });

  it.each([
    "https://taskedin.example/en/pricing?plan=team#details",
    "https://taskedin.example/en/pricing?plan=team#overview"
  ])("restores focus for current-document navigation to %s", (href) => {
    expect(
      navigationActivationKeepsPageOpen({ button: 0, currentHref, href, target: "_self" })
    ).toBe(true);
  });

  it.each([
    "https://taskedin.example/en/features?plan=team#overview",
    "https://taskedin.example/en/pricing?plan=business#overview"
  ])("does not restore focus for a different path or query at %s", (href) => {
    expect(
      navigationActivationKeepsPageOpen({ button: 0, currentHref, href, target: "_self" })
    ).toBe(false);
  });

  it.each([
    { activation: { button: 0, target: "_blank" }, scenario: "new tab" },
    { activation: { button: 1, target: "_self" }, scenario: "middle click" },
    { activation: { button: 0, ctrlKey: true }, scenario: "control click" },
    { activation: { button: 0, metaKey: true }, scenario: "meta click" },
    { activation: { button: 0, shiftKey: true }, scenario: "shift click" },
    { activation: { altKey: true, button: 0 }, scenario: "alt click" },
    { activation: { button: 0, download: true }, scenario: "download" }
  ])("restores focus when $scenario leaves the current page open", ({ activation }) => {
    expect(navigationActivationKeepsPageOpen(activation)).toBe(true);
  });

  it.each([2, 3, 4])("ignores non-navigation pointer button %i", (button) => {
    expect(navigationActivationShouldClose(button)).toBe(false);
    expect(
      navigationActivationKeepsPageOpen({
        button,
        currentHref,
        href: "https://taskedin.example/en/pricing?plan=team#details"
      })
    ).toBe(false);
  });

  it("closes and restores for a middle-button navigation activation", () => {
    expect(navigationActivationShouldClose(1)).toBe(true);
    expect(navigationActivationKeepsPageOpen({ button: 1 })).toBe(true);
  });
});
