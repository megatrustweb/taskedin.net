import { readStylesheet } from "../../styles/read-stylesheet";

import postcss, { type Declaration, type Root } from "postcss";
import { describe, expect, it } from "vitest";

const globalMotion = readStylesheet(new URL("../../styles/motion.css", import.meta.url));
const css = [
  globalMotion,
  readStylesheet(new URL("../../styles/home-stagger.css", import.meta.url)),
  readStylesheet(new URL("../../styles/home-stagger-delays.css", import.meta.url))
].join("\n");
const root = postcss.parse(css);

function declarations(selector: string, tree: Root = root) {
  const result = new Map<string, string>();
  const normalizedSelector = selector.replace(/\s+/g, " ").trim();
  tree.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, " ").trim() === normalizedSelector) {
      rule.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
      });
    }
  });
  return result;
}

function selectorsDeclaring(property: string, value: string) {
  const selectors: string[] = [];
  root.walkRules((rule) => {
    rule.walkDecls(property, (declaration) => {
      if (declaration.value === value) selectors.push(rule.selector.replace(/\s+/g, " ").trim());
    });
  });
  return selectors;
}

describe("Home adaptive motion CSS", () => {
  it("keeps stagger invalidations local to the Home family and checks the current hero's shell", () => {
    const entry = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));
    expect(entry).toContain('@import "./home-stagger.css"');
    expect(entry).toContain('@import "./home-stagger-delays.css"');
    expect(globalMotion).not.toContain("--home-stagger-delay");
    expect(globalMotion).not.toMatch(/html:is\(\[data-motion-bootstrap[^{}]+?:has\(/);
    expect(globalMotion).toContain('html:has(> body > .site-shell[data-motion-profile="off"])');
  });

  it("uses browser-compatible resolved custom properties instead of typed multiplication", () => {
    expect(css).not.toMatch(/calc\([^)]*\*/);
  });

  it("hides only an enhanced prepared boundary and reveals with policy-scaled transform/opacity", () => {
    const prePaintDeferredSelector = selectorsDeclaring("opacity", "0").find(
      (selector) =>
        selector.includes('html:is([data-motion-bootstrap="enabled"]') &&
        selector.includes('[data-motion-entrance="deferred"]') &&
        selector.includes(":not([data-motion-enhanced])")
    );
    const prepared = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"][data-motion-replay="false"][data-motion-state="prepared"]'
    );
    const revealed = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"][data-motion-replay="false"][data-motion-state="revealed"]'
    );

    expect(prePaintDeferredSelector).toBeDefined();
    expect(prepared.get("opacity")).toBe("0");
    expect(prepared.get("transform")).toBe("translateY(var(--motion-boundary-translation))");
    expect(revealed.get("opacity")).toBe("1");
    expect(revealed.get("transform")).toBe("translateY(0)");
    const heroAnimationSelectors = selectorsDeclaring("animation-name", "home-hero-reveal");
    expect(heroAnimationSelectors).toHaveLength(1);
    expect(heroAnimationSelectors[0]).toContain('[data-motion-entrance="deferred"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-state="revealed"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-entrance="immediate"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-state="visible"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-staged="false"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-staged="true"]');
    expect(heroAnimationSelectors[0]).toContain('[data-motion-state="hero-revealed"]');
    expect(heroAnimationSelectors[0]).toContain(".home-hero");
    expect(css).not.toContain(
      '[data-motion-entrance="immediate"][data-motion-state="visible"] :is('
    );

    const browser = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"] .home-hero .home-hero__device--browser'
    );
    const mobile = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"] .home-hero .home-hero__device--mobile'
    );
    expect(browser.get("animation-delay")).toBe("var(--hero-media-delay)");
    expect(browser.get("animation-duration")).toBe("var(--hero-media-duration)");
    expect(browser.get("animation-name")).toBeUndefined();
    expect(mobile.get("animation-delay")).toBe("var(--hero-mobile-delay)");
    expect(mobile.get("animation-duration")).toBe("var(--hero-mobile-duration)");
    expect(mobile.get("animation-name")).toBeUndefined();
    const mediaRevealSelectors = selectorsDeclaring("animation-name", "home-hero-media-reveal");
    expect(mediaRevealSelectors).toHaveLength(2);
    expect(
      mediaRevealSelectors.every(
        (selector) =>
          selector.includes('[data-motion-staged="true"][data-motion-state="hero-revealed"]') &&
          selector.includes(".home-hero__device--")
      )
    ).toBe(true);
  });

  it("keeps the replay boundary stable while its content runs a staggered fade-in-up sequence", () => {
    const replay = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"][data-motion-replay="true"]'
    );
    const upwardReplay = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"][data-motion-replay="true"][data-motion-direction="up"]'
    );
    const prepared = declarations(
      '[data-motion-boundary][data-motion-enhanced="true"][data-motion-replay="true"][data-motion-state="prepared"]'
    );
    const revealSelectors = selectorsDeclaring("animation-name", "home-section-content-reveal");
    const headingRevealSelectors = selectorsDeclaring(
      "animation-name",
      "home-section-heading-blur-up-reveal"
    );
    const preparedItemSelector = selectorsDeclaring(
      "transition-property",
      "opacity, transform"
    ).find(
      (selector) =>
        selector.includes('[data-motion-replay="true"]') &&
        selector.includes('[data-motion-state="prepared"]') &&
        selector.includes('data-motion-sequence="staggered"')
    );

    expect(replay.get("opacity")).toBe("1");
    expect(replay.get("transform")).toBe("none");
    expect(replay.get("--home-section-prepare-duration")).toBe("240ms");
    expect(upwardReplay.get("--home-section-prepare-duration")).toBe("0ms");
    expect(prepared.get("pointer-events")).toBe("none");
    expect(preparedItemSelector).toBeDefined();
    expect(declarations(preparedItemSelector!).get("opacity")).toBe("0");
    expect(declarations(preparedItemSelector!).get("transform")).toBe(
      "translateY(var(--motion-boundary-translation))"
    );
    expect(declarations(preparedItemSelector!).get("transition-duration")).toBe(
      "var(--home-section-prepare-duration)"
    );
    expect(revealSelectors).toHaveLength(1);
    expect(revealSelectors[0]).not.toContain(".cms-section-heading > *");
    expect(revealSelectors[0]).toContain(".home-benefit-list > li");
    // The centered Use Cases rail exposes adjacent copies at both ends of the loop.
    expect(preparedItemSelector).toContain(".home-carousel__slide[data-carousel-copy]");
    expect(revealSelectors[0]).toContain(".home-carousel__slide[data-carousel-copy]");
    expect(revealSelectors[0]).toContain(".home-logo-marquee");
    expect(revealSelectors[0]).toContain(".home-logo-metrics");
    expect(revealSelectors[0]).toContain(".home-pricing__card");
    expect(declarations(revealSelectors[0]!).get("animation-duration")).toBe("560ms");
    expect(declarations(revealSelectors[0]!).get("animation-delay")).toBe(
      "var(--home-stagger-delay)"
    );
    expect(headingRevealSelectors).toHaveLength(1);
    expect(headingRevealSelectors[0]).toContain(".cms-section-heading > *");
    expect(declarations(headingRevealSelectors[0]!).get("animation-duration")).toBe("720ms");
    expect(declarations(headingRevealSelectors[0]!).get("animation-delay")).toBe(
      "var(--home-stagger-delay)"
    );
    const preparedHeadingSelector = selectorsDeclaring(
      "transition-property",
      "filter, opacity, transform"
    ).find(
      (selector) =>
        selector.includes('[data-motion-replay="true"]') &&
        selector.includes('[data-motion-state="prepared"]') &&
        selector.includes(".cms-section-heading > *")
    );
    expect(preparedHeadingSelector).toBeDefined();
    expect(declarations(preparedHeadingSelector!).get("filter")).toBe("blur(8px)");
    expect(declarations(preparedHeadingSelector!).get("transform")).toBe(
      "translateY(var(--motion-heading-translation-negative))"
    );
    expect(css).toContain("--home-stagger-delay: 80ms");
    expect(css).toContain("--home-stagger-delay: 200ms");
    expect(css).toContain("--home-stagger-delay: 320ms");
    expect(css).toContain("--home-stagger-delay: 440ms");
    expect(css).toContain("--home-stagger-delay: 1080ms");
    expect(css).toContain('[data-motion-state="prepared"]:focus-within');
  });

  it("prepares eligible deferred boundaries before hydration can paint them", () => {
    const prepaintSelector = selectorsDeclaring("opacity", "0").find(
      (selector) =>
        selector.includes('[data-motion-bootstrap="enabled"]') &&
        selector.includes('[data-motion-bootstrap="ready"]') &&
        selector.includes('.site-shell:not([data-motion-profile="off"])') &&
        selector.includes(":not([data-motion-enhanced])") &&
        selector.includes('[data-motion-entrance="deferred"]')
    );

    expect(prepaintSelector).toBeDefined();
  });

  it("stages the hydrated Hero without title-specific typewriter or bounce motion", () => {
    expect(css).toContain('[data-motion-state="hero-prepared"]');
    expect(css).toContain('[data-motion-state="hero-revealed"]');
    expect(css).not.toContain("cms-section-title-typewriter");
    expect(css).not.toContain("cms-section-title-bounce");
    expect(css).not.toContain("data-title-motion");
    expect(css).toContain("@keyframes home-section-content-reveal");
    expect(css).toContain("@keyframes home-section-heading-blur-up-reveal");
    expect(css).toContain("@keyframes home-hero-text-blur-up-reveal");
    const prepaintHeroSelector = selectorsDeclaring("filter", "blur(8px)").find(
      (selector) =>
        selector.includes('[data-motion-bootstrap="enabled"]') &&
        selector.includes('[data-motion-bootstrap="ready"]') &&
        selector.includes('[data-motion-state="hero-prepared"]') &&
        selector.includes(".home-hero__headline")
    );
    expect(prepaintHeroSelector).toBeDefined();
    expect(declarations(prepaintHeroSelector!).get("opacity")).toBe("0");
    expect(declarations(prepaintHeroSelector!).get("transform")).toBe(
      "translateY(var(--hero-text-blur-y))"
    );
  });

  it("gives upcoming and outgoing phrases distinct exact vertical tracks", () => {
    const upcoming = declarations(
      '.home-rotating-phrases[data-phrases-mode="rotating"] .home-rotating-phrases__phrase[data-phrase-state="upcoming"]'
    );
    const outgoing = declarations(
      '.home-rotating-phrases[data-phrases-mode="rotating"] .home-rotating-phrases__phrase[data-phrase-state="outgoing"]'
    );

    expect(upcoming.get("opacity")).toBe("0");
    expect(upcoming.get("transform")).toBe(
      "translateY(var(--phrase-enter-translation)) rotateX(var(--phrase-enter-rotation)) scale(var(--phrase-scale-from))"
    );
    expect(outgoing.get("opacity")).toBe("0");
    expect(outgoing.get("transform")).toBe(
      "translateY(var(--phrase-translation)) rotateX(var(--phrase-exit-rotation)) scale(var(--phrase-scale-from))"
    );
  });

  it("shows one stable phrase without transition when rotation is disabled", () => {
    const stable = declarations(
      '.home-rotating-phrases[data-phrases-mode="stable"] .home-rotating-phrases__phrase[data-phrase-state="stable"]'
    );
    const suppressed = declarations(
      '.home-rotating-phrases[data-phrases-mode="stable"] .home-rotating-phrases__phrase[data-phrase-state="suppressed"]'
    );

    expect(stable.get("opacity")).toBe("1");
    expect(stable.get("transition-duration")).toBe("0ms");
    expect(suppressed.get("opacity")).toBe("0");
    expect(suppressed.get("visibility")).toBe("hidden");
  });

  it("uses one continuous reusable track with per-shape duration and phase", () => {
    const running = declarations('[data-hero-decoration-state="running"] .home-hero__shape-body');
    const paused = declarations('[data-hero-decoration-state="paused"] .home-hero__shape-body');

    expect(css).toContain("@keyframes home-hero-float");
    expect(css).toContain("var(--hero-shape-x-from)");
    expect(css).toContain("var(--hero-shape-x-to)");
    expect(css).toContain("var(--hero-shape-y-from)");
    expect(css).toContain("var(--hero-shape-y-to)");
    expect(css).not.toContain("var(--hero-shape-y-7)");
    expect(running.get("animation-delay")).toBe("var(--hero-shape-delay)");
    expect(running.get("animation-duration")).toBe("var(--hero-shape-duration)");
    expect(running.get("animation-name")).toBe("home-hero-float");
    expect(running.get("animation-play-state")).toBe("running");
    expect(running.get("animation-timing-function")).toBe("cubic-bezier(0.42, 0, 0.58, 1)");
    expect(running.get("will-change")).toBe("transform");
    expect(paused.get("animation-delay")).toBe("var(--hero-shape-delay)");
    expect(paused.get("animation-duration")).toBe("var(--hero-shape-duration)");
    expect(paused.get("animation-name")).toBe("home-hero-float");
    expect(paused.get("animation-play-state")).toBe("paused");
    expect(paused.get("will-change")).toBeUndefined();
  });

  it("uses the resolved FAQ indicator duration for the plus-to-minus stroke", () => {
    const indicatorStroke = declarations(
      ".home-faq__indicator::before,\n.home-faq__indicator::after"
    );
    expect(indicatorStroke.get("transition")).toBe(
      "transform var(--faq-indicator-duration, 300ms) ease-out"
    );
    expect(css).not.toContain("transition: transform var(--motion-duration) ease-out");
  });

  it("uses real opacity/transform transitions for tab and capability states", () => {
    const panel = declarations('.home-tabs[data-tabs-enhanced="true"] .home-tabs__panel');
    const active = declarations(
      '.home-tabs[data-tabs-enhanced="true"] .home-tabs__panel[data-tab-panel-state="active"]'
    );
    const outgoing = declarations(
      '.home-tabs[data-tabs-enhanced="true"] .home-tabs__panel[data-tab-panel-state="outgoing"]'
    );
    const capability = declarations(".home-capability-selector .home-feature-card");
    const secondCapability = declarations(
      '.home-capability-selector[data-capability-active-index="1"]'
    );

    expect(panel.get("transition-duration")).toBe("var(--solution-tabs-duration, 300ms)");
    expect(panel.get("transition-property")).toBe("opacity, transform");
    expect(active.get("opacity")).toBe("1");
    expect(active.get("transform")).toBe("translateY(0)");
    expect(outgoing.get("opacity")).toBe("0");
    expect(outgoing.get("transform")).not.toBe("none");
    expect(capability.get("transition-duration")).toBe(
      "var(--capability-transition-duration, 750ms)"
    );
    expect(capability.get("transition-timing-function")).toBe("cubic-bezier(0.22, 1, 0.36, 1)");
    expect(secondCapability.get("grid-template-columns")).toBeUndefined();
  });

  it("retains 44px controls and exact MD3 adaptive boundaries", () => {
    const control = declarations(".home-carousel__control");

    expect(control.get("min-block-size")).toBe("44px");
    expect(control.get("min-inline-size")).toBe("44px");
    for (const query of [
      "(width < 600px)",
      "(600px <= width < 840px)",
      "(840px <= width < 1200px)",
      "(1200px <= width < 1600px)",
      "(width >= 1600px)"
    ]) {
      expect(css).toContain(`@media ${query}`);
    }
  });

  it("gives the showcase and quote autoplay controls a visible 44px icon-button contract", () => {
    const autoplay = declarations(
      ":is(.home-showcase-rail, .home-testimonials) .home-carousel__autoplay"
    );

    expect(autoplay.get("display")).toBe("inline-flex");
    expect(autoplay.get("min-block-size")).toBe("44px");
    expect(autoplay.get("min-inline-size")).toBe("44px");
    expect(autoplay.get("border-radius")).toBe("999px");
  });
});
