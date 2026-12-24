import { readFileSync } from "node:fs";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../styles/about-figma.css", import.meta.url), "utf8");
const revealCss = readFileSync(
  new URL("../../styles/about-scroll-reveal.css", import.meta.url),
  "utf8"
);
const timelineCss = readFileSync(
  new URL("../../styles/about-timeline.css", import.meta.url),
  "utf8"
);
const experienceCss = readFileSync(
  new URL("../../styles/about-experience.css", import.meta.url),
  "utf8"
);
const root = postcss.parse(css);
const revealRoot = postcss.parse(revealCss);
const experienceRoot = postcss.parse(experienceCss);

function declarations(selector: string, stylesheet = root) {
  const result = new Map<string, string>();
  stylesheet.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function declarationsAtMedia(query: string, selector: string) {
  const result = new Map<string, string>();
  root.walkAtRules("media", (rule) => {
    if (rule.params !== query) return;
    rule.walkRules((child) => {
      if (child.selector.replace(/\s+/g, " ").trim() !== selector) return;
      child.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
      });
    });
  });
  return result;
}

function keyframeDeclarations(name: string, step: string) {
  const result = new Map<string, string>();
  root.walkAtRules("keyframes", (rule) => {
    if (rule.params !== name) return;
    rule.walkRules((child) => {
      if (child.selector.replace(/\s+/g, " ").trim() !== step) return;
      child.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
      });
    });
  });
  return result;
}

describe("About Hero product media", () => {
  it("inherits adaptive page, card, and elevation tokens", () => {
    const section = declarations(".about-section");
    const card = declarations(".about-card");

    expect(section.get("--about-card-shadow")).toBe("var(--shadow-card)");
    expect(card.get("background")).toBe("var(--color-surface)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .about-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .about-section');
  });

  it("keeps the branded timeline legible while adapting glass and surrounding results", () => {
    const resultsSection = declarations(".about-section--cards_grid--aboutResults", experienceRoot);
    const brandCard = declarations(".about-brands__marquee .home-logo-card", experienceRoot);

    expect(timelineCss).toContain("color: var(--color-on-dark)");
    expect(timelineCss).toContain("background: var(--about-timeline-glass)");
    expect(resultsSection.get("background")).toContain("var(--color-surface-soft)");
    expect(brandCard.get("background")).toBe("var(--color-surface-elevated)");
  });

  it("keeps the Hero compact with a restrained responsive title scale", () => {
    const section = declarations(".section-shell.about-section--inner_hero--aboutHero");
    const hero = declarations(".about-hero");
    const title = declarations(".about-hero .cms-section-heading h1");
    const largeHero = declarationsAtMedia("(min-width: 1200px)", ".about-hero");

    expect(section.get("padding-block")).toBe("clamp(36px, 4vw, 64px)");
    expect(hero.get("min-block-size")).toBe("480px");
    expect(largeHero.get("min-block-size")).toBe("500px");
    expect(title.get("font-size")).toBe("clamp(2.25rem, 4.5vw, 3.625rem)");
  });

  it("renders the product image without a surrounding frame and keeps image-only elevation", () => {
    const stage = declarations(".about-hero__media");
    const image = declarations(".about-hero__media > .cms-media img");

    expect(stage.get("background")).toBe("transparent");
    expect(stage.get("border")).toBe("0");
    expect(stage.get("border-radius")).toBe("0");
    expect(stage.get("box-shadow")).toBe("none");
    expect(stage.get("overflow")).toBe("visible");
    expect(stage.get("padding")).toBe("0");
    expect(image.get("filter")).toContain("drop-shadow(");
  });

  it("runs the restored side-to-side rotation on the inner media after the staged entrance", () => {
    const media = declarations(".about-hero__media > .cms-media");
    const enhancedStage = declarations('[data-motion-enhanced="true"] .about-hero__media');
    const enhancedMedia = declarations(
      '[data-motion-enhanced="true"] .about-hero__media > .cms-media'
    );
    const stagedReveal = declarations(
      '.about-section [data-motion-boundary][data-motion-enhanced="true"][data-motion-staged="true"][data-motion-state="hero-revealed"] .about-hero > *',
      revealRoot
    );
    const start = keyframeDeclarations("about-dashboard-float", "0%, 100%");
    const midpoint = keyframeDeclarations("about-dashboard-float", "50%");

    expect(media.get("--about-hero-tilt-start")).toBe("-1.75deg");
    expect(media.get("--about-hero-tilt-end")).toBe("1.25deg");
    expect(media.get("transform-origin")).toBe("50% 72%");
    expect(enhancedStage.get("animation")).toBeUndefined();
    expect(enhancedMedia.get("animation")).toContain("about-dashboard-float");
    expect(stagedReveal.get("animation")).toContain("home-section-content-reveal");
    expect(start.get("transform")).toContain("rotate(var(--about-hero-tilt-start))");
    expect(midpoint.get("transform")).toContain("rotate(var(--about-hero-tilt-end))");
    expect(revealCss).toContain('[data-motion-bootstrap="ready"]');
  });

  it("reverses decorative tilt without mirroring RTL media and disables motion when requested", () => {
    const rtlMedia = declarations('[dir="rtl"] .about-hero__media > .cms-media');
    const reducedMedia = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      '[data-motion-enhanced="true"] .about-hero__media > .cms-media'
    );

    expect(rtlMedia.get("--about-hero-tilt-start")).toBe("1.75deg");
    expect(rtlMedia.get("--about-hero-tilt-end")).toBe("-1.25deg");
    expect(rtlMedia.get("scale")).toBeUndefined();
    expect(reducedMedia.get("animation")).toBe("none");
    expect(reducedMedia.get("will-change")).toBe("auto");
  });
});
