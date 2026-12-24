import { readStylesheet } from "../../styles/read-stylesheet";
import { readFileSync } from "node:fs";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readStylesheet(new URL("../../styles/shell.css", import.meta.url));
const root = postcss.parse(css);
const baseCss = readFileSync(new URL("../../styles/base.css", import.meta.url), "utf8");
const baseRoot = postcss.parse(baseCss);
const normalizedCss = css.replace(/\s+/g, " ");

function declarations(selector: string) {
  const result = new Map<string, string>();
  const normalizedSelector = selector.replace(/\s+/g, " ").trim();
  root.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, " ").trim() === normalizedSelector) {
      rule.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value);
      });
    }
  });
  return result;
}

function baseDeclarations(selector: string) {
  const result = new Map<string, string>();
  const normalizedSelector = selector.replace(/\s+/g, " ").trim();
  baseRoot.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, " ").trim() === normalizedSelector) {
      rule.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value);
      });
    }
  });
  return result;
}

function declarationsAtMedia(query: string, selector: string, containerQuery?: string) {
  const result = new Map<string, string>();
  const normalizedSelector = selector.replace(/\s+/g, " ").trim();
  root.walkAtRules("media", (mediaRule) => {
    if (mediaRule.params !== query) return;
    mediaRule.walkRules((rule) => {
      // walkRules also visits the independent zoom layout inside @container.
      const scope = rule.parent;
      if (containerQuery === undefined) {
        if (scope !== mediaRule) return;
      } else if (
        scope?.type !== "atrule" ||
        scope.name !== "container" ||
        scope.params !== containerQuery ||
        scope.parent !== mediaRule
      )
        return;
      if (rule.selector.replace(/\s+/g, " ").trim() !== normalizedSelector) return;
      rule.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value);
      });
    });
  });
  return result;
}

describe("navigation hydration geometry", () => {
  it("matches the approved two-tier desktop header geometry", () => {
    expect(declarations(".shell-marketing-banner").get("min-block-size")).toBe("36px");
    expect(declarations(".shell-marketing-banner").get("font-size")).toBe("15px");
    expect(declarations(".shell-marketing-banner p").get("font-size")).toBe("15px");
    expect(declarations(".shell-marketing-banner[hidden]").get("display")).toBe("none");
    expect(
      declarations('html[data-marketing-banner-dismissed="true"] .shell-marketing-banner').get(
        "display"
      )
    ).toBe("none");
    expect(declarations(".shell-header-row").get("min-block-size")).toBe("72px");
  });

  it("exposes tooltips and a contained, touch-friendly appearance menu", () => {
    expect(declarations(".shell-header-tooltip").get("opacity")).toBe("0");
    expect(
      declarations(
        ".shell-header-tool:hover .shell-header-tooltip, .shell-header-tool:has(:focus-visible) .shell-header-tooltip"
      ).get("opacity")
    ).toBe("1");
    expect(
      declarations(".shell-header-tool:is(:hover, :focus-within) .shell-header-tooltip").get(
        "opacity"
      )
    ).toBeUndefined();
    expect(declarations(".shell-color-scheme-menu").get("max-inline-size")).toContain("100vw");
    expect(declarations(".shell-color-scheme-option").get("min-block-size")).toBe("44px");
    expect(declarations(".shell-color-scheme-option").get("cursor")).toBe("pointer");
    expect(
      declarationsAtMedia(
        "(prefers-reduced-motion: reduce)",
        ".shell-color-scheme-chevron, .shell-color-scheme-option"
      ).get("transition")
    ).toBe("none");
    expect(normalizedCss).not.toContain('[aria-disabled="true"]');
  });

  it("uses smaller desktop CTAs and preserves touch-friendly drawer actions", () => {
    expect(
      declarations(".shell-actions .cms-link, .shell-mobile-actions .cms-link").get("font-size")
    ).toBe("14px");
    expect(declarations(".shell-actions--desktop .cms-link").get("block-size")).toBe("40px");
    expect(declarations(".shell-actions--desktop .cms-link").get("min-block-size")).toBe("40px");
    expect(declarations(".shell-mobile-actions .cms-link").get("min-block-size")).toBe("42px");
  });

  it("centers desktop navigation between equal outer tracks", () => {
    const row = declarationsAtMedia("(min-width: 840px)", ".shell-header-row");
    const navigationSurface = declarationsAtMedia(
      "(min-width: 840px)",
      ".shell-navigation-surface.shell-drawer"
    );

    expect(row.get("display")).toBe("grid");
    expect(row.get("grid-template-columns")).toBe("minmax(0, 1fr) auto minmax(0, 1fr)");
    expect(navigationSurface.get("justify-content")).toBe("center");
    expect(declarationsAtMedia("(min-width: 840px)", ".shell-header-end").get("justify-self")).toBe(
      "end"
    );
  });

  it("wraps navigation below actions when zoom narrows the desktop header", () => {
    const media = "(min-width: 840px)";
    const narrow = "site-header (width < min(95vw, 1200px))";
    expect(
      declarationsAtMedia(media, ".shell-header-row", narrow).get("grid-template-columns")
    ).toBe("auto minmax(0, 1fr) auto");
    const surface = declarationsAtMedia(media, ".shell-navigation-surface.shell-drawer", narrow);
    expect(surface.get("grid-column")).toBe("1 / -1");
    expect(surface.get("grid-row")).toBe("2");
  });

  it("sizes the selected-page underline from its label and keeps it close to the text", () => {
    const underline = declarations(
      '.shell-nav-item[data-current="true"] > .cms-link .shell-nav-label::after, .shell-nav-item[data-current="true"] > .shell-navigation-group-heading > .cms-link .shell-nav-label::after, .shell-nav-item[data-current="true"] > .shell-navigation-group-heading > .shell-group-trigger .shell-nav-label::after'
    );

    expect(underline.get("inline-size")).toBe("72%");
    expect(underline.get("inset-block-end")).toBe("-8px");
    expect(underline.get("inset-inline")).toBe("0");
    expect(underline.get("margin-inline")).toBe("auto");
    expect(underline.has("transform")).toBe(false);
    expect(normalizedCss).not.toMatch(/\[dir="rtl"\][^{}]*\.shell-nav-label::after/);
  });

  it("fades and lifts desktop menu items for hover and keyboard focus", () => {
    const sharedMenuItem = declarations(
      ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
    );
    const menuItem = declarationsAtMedia(
      "(min-width: 840px)",
      ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
    );
    const interactiveMenuItem = declarationsAtMedia(
      "(min-width: 840px)",
      ".shell-nav-item > .cms-link:is(:hover, :focus-visible), .shell-navigation-group-heading > .cms-link:is(:hover, :focus-visible), .shell-group-trigger:is(:hover, :focus-visible)"
    );
    const reducedMotionMenuItem = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
    );

    expect(sharedMenuItem.get("font-size")).toBe("var(--type-label-size)");
    expect(sharedMenuItem.get("font-weight")).toBe("var(--type-label-weight)");
    expect(menuItem.get("font-size")).toBeUndefined();
    expect(menuItem.get("font-weight")).toBeUndefined();
    expect(
      declarations(
        ".shell-menu-button, .shell-drawer-close, .shell-group-trigger, .shell-mobile-group-trigger"
      ).get("font")
    ).toBe("inherit");
    expect(menuItem.get("transition")).toContain("color 200ms ease-out");
    expect(menuItem.get("transition")).toContain("transform 500ms");
    expect(interactiveMenuItem.get("color")).toBe("var(--color-primary)");
    expect(interactiveMenuItem.get("transform")).toBe("translateY(-2px)");
    expect(reducedMotionMenuItem.get("transition")).toBe("none");
  });

  it("keeps the grouped label and arrow inside the same styled control", () => {
    expect(declarations(".shell-group-indicator").get("color")).toBe("inherit");
    expect(normalizedCss).not.toContain(".shell-group-heading:is(:hover, :focus-within)");
  });

  it("keeps full navigation and header tools collision-free throughout the expanded window", () => {
    expect(declarationsAtMedia("(min-width: 840px)", ".shell-nav--responsive").get("display")).toBe(
      "flex"
    );
    expect(
      declarationsAtMedia("(min-width: 840px)", ".shell-navigation-surface.shell-drawer").get(
        "position"
      )
    ).toBe("static");
    expect(
      declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".shell-actions--desktop"
      ).get("display")
    ).toBe("none");
    expect(declarations(".shell-header-end, .shell-header-tools").get("display")).toBe("flex");
    expect(declarations(".shell-header-tools").get("gap")).toBe("2px");
    expect(
      declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
      ).get("padding-inline")
    ).toBe("3px");
    expect(
      declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
      ).get("font-size")
    ).toBeUndefined();
    expect(
      declarationsAtMedia(
        "(1200px <= width < 1360px)",
        ".shell-nav-item > .cms-link, .shell-navigation-group-heading > .cms-link, .shell-group-trigger"
      ).get("font-size")
    ).toBeUndefined();
  });

  it("slides between full, hidden, and main-navigation-only header states", () => {
    expect(declarations('.shell-header[data-scroll-state="top"]').get("inset-block-start")).toBe(
      "auto"
    );
    expect(declarations(".shell-header[data-flow-exit]").get("transition")).toBe("none");
    expect(normalizedCss).toContain('.shell-header[data-scroll-state="hidden"]');
    expect(normalizedCss).toContain('.shell-header[data-scroll-state="nav"]');
    expect(normalizedCss).toContain(
      "transform: translateY(calc(-1 * var(--shell-marketing-banner-height)))"
    );
  });

  it("sizes the Google Play graphic by its visible area rather than the transparent PNG rim", () => {
    const link = declarations(
      ".shell-footer-store-links .cms-link:has(.home-store-badge-artwork--google-play)"
    );
    const art = declarations(".shell-footer-store-links .home-store-badge-artwork--google-play");
    expect(link.get("inline-size")).toBe("calc(40px * 564 / 168)");
    expect(art.get("block-size")).toBe("calc(40px * 250 / 168)");
    expect(art.get("max-inline-size")).toBe("none");
    expect(art.get("transform")).toBe("none");
  });

  it("places the back-to-top action on the locale logical start edge", () => {
    expect(declarations(".shell-scroll-top").get("inset-inline-start")).toContain(
      "safe-area-inset-left"
    );
    expect(declarations(".shell-scroll-top").get("position")).toBe("fixed");
  });

  it("keeps the back-to-top exit visible for the same medium rise duration as entry", () => {
    const button = declarations(".shell-scroll-top");
    const visibleButton = declarations('.shell-scroll-top[data-visible="true"]');
    const icon = declarations(".shell-scroll-top svg");

    expect(button.get("--shell-scroll-top-motion-duration")).toBe("280ms");
    expect(button.get("transition")).toContain(
      "visibility 0s linear var(--shell-scroll-top-motion-duration)"
    );
    expect(visibleButton.get("transition-delay")).toBe("0s");
    expect(icon.get("animation-duration")).toBe("var(--shell-scroll-top-motion-duration)");
  });

  it("keeps the stronger thumb at rest without blocking the WebKit hover color", () => {
    const fallback = baseDeclarations("html").get("scrollbar-color");
    expect(fallback).toContain("var(--color-primary-strong)");
    baseRoot.walkDecls("scrollbar-color", (color) => {
      expect(color.parent?.parent).toMatchObject({
        name: "supports",
        params: "not selector(::-webkit-scrollbar-thumb)"
      });
    });
    expect(baseDeclarations("html").get("scrollbar-width")).toBeUndefined();
    expect(baseDeclarations("html::-webkit-scrollbar").get("inline-size")).toBeUndefined();
    expect(baseDeclarations("html::-webkit-scrollbar").get("block-size")).toBeUndefined();
    expect(baseDeclarations("html::-webkit-scrollbar-thumb").get("background")).toContain(
      "var(--color-primary-strong)"
    );
    expect(
      baseDeclarations("html::-webkit-scrollbar-thumb:hover").get("background-image")
    ).toContain("var(--color-primary) 38%");
    expect(
      baseDeclarations("html::-webkit-scrollbar, html::-webkit-scrollbar-track").get("background")
    ).toContain("var(--color-surface-soft)");
  });

  it("keeps the unenhanced mobile drawer out of document flow", () => {
    const drawer = declarations('.shell-drawer[data-enhanced="false"]');

    expect(drawer.get("block-size")).toBe("100dvh");
    expect(drawer.get("position")).toBe("fixed");
    expect(drawer.get("opacity")).toBe("0");
    expect(drawer.get("visibility")).toBe("hidden");
    expect(
      declarationsAtMedia("(width < 840px)", '.shell-drawer[data-enhanced="false"]').get(
        "content-visibility"
      )
    ).toBe("hidden");
  });

  it("exposes the unenhanced drawer and desktop submenus through focus without expanding them initially", () => {
    expect(declarations(".shell-menu-wrap").get("display")).toBe("contents");
    const focusedDrawer = declarations(
      '.shell-menu-wrap:focus-within .shell-drawer[data-enhanced="false"]'
    );
    expect(focusedDrawer.get("content-visibility")).toBe("visible");
    expect(focusedDrawer.get("visibility")).toBe("visible");
    expect(normalizedCss).toContain(
      '.shell-nav--responsive[data-enhanced="false"] .shell-nav-item--group:focus-within > .shell-submenu'
    );
    expect(
      declarations('.shell-nav--responsive[data-enhanced="false"] .shell-submenu').get("position")
    ).toBe("absolute");
  });
});
