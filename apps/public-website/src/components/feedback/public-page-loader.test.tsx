import { readFileSync } from "node:fs";
import postcss, { type Declaration } from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PublicPageLoader, type PublicPageLoaderPhase } from "./public-page-loader";
import { PublicPageLoaderPreferenceSync } from "./public-page-loader-preference";

function elementSequence(markup: string) {
  return Array.from(markup.matchAll(/<(?!\/)([a-z][a-z0-9]*)\b/gi), (match) => match[1]);
}

const loaderCss = readFileSync(new URL("./public-page-loader.module.css", import.meta.url), "utf8");
const loaderCssRoot = postcss.parse(loaderCss);

function declarations(selector: string) {
  const result = new Map<string, string>();
  loaderCssRoot.walkRules(selector, (rule) => {
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value);
    });
  });
  return result;
}

describe("PublicPageLoader", () => {
  it("starts the same initial exit on a leading pricing or Home hero and skips hidden layout", () => {
    const selectors: string[] = [];
    loaderCssRoot.walkRules((rule) => {
      if (rule.selector.includes('[data-loader-phase="exiting"]')) selectors.push(rule.selector);
    });
    expect(selectors).toHaveLength(1);
    expect(selectors[0]).toContain(".home-section--hero--homeHeroV2");
    expect(selectors[0]).toContain(".pricing-page-section--inner_hero--pricingHero");
    expect(selectors[0]).toContain(":first-of-type");
    expect(declarations('.page[data-loader-phase="hidden"]').get("content-visibility")).toBe(
      "hidden"
    );
  });

  it("suppresses a disabled initial loader from the server-rendered preference", () => {
    const disabled = renderToStaticMarkup(
      <PublicPageLoaderPreferenceSync siteSettings={{ publicPageLoaderEnabled: false }} />
    );
    expect(disabled).toContain('data-loader-disabled="true"');
    expect(
      declarations(".page[data-loader-initial]:has(~ [data-loader-disabled])").get("display")
    ).toBe("none");
    expect(renderToStaticMarkup(<PublicPageLoaderPreferenceSync />)).toBe("");
  });

  it("renders concise bilingual loading feedback in the former headline style", () => {
    const markup = renderToStaticMarkup(<PublicPageLoader />);

    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain('data-loader-phase="loading"');
    expect(markup).toContain("/brand/taskedin-favicon.png");
    expect(markup).toContain('fetchPriority="low"');
    expect(markup).not.toContain('rel="preload"');
    expect(markup).toContain("<strong>Your workspace is almost ready.</strong>");
    expect(markup).toContain("<strong>لحظات قليلة ويصبح كل شيء جاهزًا.</strong>");
    expect(markup).not.toContain("Preparing your Taskedin experience");
    expect(markup).not.toContain("نجهّز لك تجربة تاسكدين");
    expect(markup.match(/data-loader-stair="true"/g)).toHaveLength(10);
    expect(markup).not.toContain("<main");
  });

  it("keeps one stable ten-strip loader tree while hidden, loading, and exiting", () => {
    const hiddenMarkup = renderToStaticMarkup(
      <PublicPageLoader phase={"hidden" as PublicPageLoaderPhase} />
    );
    const loadingMarkup = renderToStaticMarkup(<PublicPageLoader />);
    const exitingMarkup = renderToStaticMarkup(<PublicPageLoader phase="exiting" />);

    expect(elementSequence(hiddenMarkup)).toEqual(elementSequence(loadingMarkup));
    expect(elementSequence(exitingMarkup)).toEqual(elementSequence(loadingMarkup));
    expect(hiddenMarkup).toContain('data-loader-phase="hidden"');
    expect(hiddenMarkup).toContain('aria-hidden="true"');
    expect(exitingMarkup).toContain('data-loader-phase="exiting"');
    expect(exitingMarkup).toContain('aria-busy="false"');
    expect(exitingMarkup).toContain('aria-hidden="true"');
    expect(exitingMarkup.match(/data-loader-stair="true"/g)).toHaveLength(10);
  });

  it("uses centered orbit geometry, a transparent logo frame, and an upward staggered exit", () => {
    expect(loaderCss).toContain("var(--color-surface-default)");
    expect(loaderCss).toContain("inline-size: min(100%, 680px)");
    expect(loaderCss).toContain("background: transparent");
    expect(loaderCss).toContain("box-shadow: none");
    expect(loaderCss).toContain("border: 3px solid var(--color-surface)");
    expect(loaderCss).toContain("var(--color-secondary)");
    expect(loaderCss).toContain("public-loader-stair-exit");
    expect(loaderCss).toContain(
      "public-loader-layer-exit 0s linear var(--loader-duration) forwards"
    );
    expect(loaderCss).toContain("translate3d(0, -101%, 0)");
    expect(loaderCss).toContain("--loader-strip-order");
    expect(loaderCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("uses one shared strip surface while preserving independent exit ordering", () => {
    const stair = declarations(".stair");
    const evenStair = declarations(".stair:nth-child(even)");

    expect(stair.get("background")).toContain("var(--color-surface-default)");
    expect(stair.get("--loader-strip-effective-order")).toBe("var(--loader-strip-order)");
    expect(evenStair.get("background")).toBeUndefined();
  });

  it("uses the title weight token for calmer bilingual loader copy", () => {
    expect(declarations(".copy strong").get("font-weight")).toBe("var(--type-title-weight)");
  });

  it("composites both layers of the loader pulse without repainting their backgrounds", () => {
    const pulses: string[] = [];
    loaderCssRoot.walkAtRules("keyframes", (rule) => {
      if (!rule.params.startsWith("public-loader-pulse")) return;
      pulses.push(rule.params);
      rule.walkDecls((decl) => {
        expect(["transform", "opacity"]).toContain(decl.prop);
      });
    });
    expect(pulses).toEqual(["public-loader-pulse", "public-loader-pulse-color"]);
    expect(declarations(".progress span::after").get("animation-delay")).toBe("inherit");
  });

  it("anchors orbit dots on a physical axis so RTL cannot shift them off their paths", () => {
    const orbitDot = declarations(".orbit::after");

    expect(orbitDot.get("inset-block-start")).toBe("50%");
    expect(orbitDot.get("right")).toBe("0");
    expect(orbitDot.get("inset-inline-end")).toBeUndefined();
    expect(orbitDot.get("transform")).toBe("translate(50%, -50%)");
  });
});
