import { readStylesheet } from "../../styles/read-stylesheet";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const figmaCss = ["home-figma.css", "logo-marquee.css"]
  .map((file) => readStylesheet(new URL(`../../styles/${file}`, import.meta.url)))
  .join("\n");
const root = postcss.parse(figmaCss);

function declarations(selector: string) {
  const result = new Map<string, string>();
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

describe("Home logo marquee CSS", () => {
  it("loads the shared rail in both families with only one negative gutter", () => {
    for (const family of ["home-figma.css", "about-experience.css"]) {
      const source = readStylesheet(new URL(`../../styles/${family}`, import.meta.url));
      expect(source).toContain('@import "./logo-marquee.css"');
      expect(source).not.toMatch(/\.about-brands__marquee\s*\{[^}]*margin-inline:/);
    }
    expect(declarations(".home-logo-rail__tracks").get("margin-inline")).toBe(
      "calc(var(--layout-gutter) * -1)"
    );
  });

  it("uses transparent compact logo rows with static motion fallbacks", () => {
    const marquee = declarations(".home-logo-marquee");
    const card = declarations(".home-logo-card");
    const track = declarations(".home-logo-marquee__track");
    const reverseTrack = declarations(
      '.home-logo-marquee[data-marquee-direction="reverse"] .home-logo-marquee__track'
    );
    const metrics = declarations(".home-logo-metrics");
    const metricValue = declarations(".home-logo-metric dd");

    expect(marquee.get("--home-logo-gap")).toBe("clamp(22px, 2.4vw, 38px)");
    expect(card.get("background")).toBe("transparent");
    expect(card.get("border")).toBe("0");
    expect(card.get("box-shadow")).toBe("none");
    expect(track.get("animation")).toContain("home-logo-marquee-forward");
    expect(reverseTrack.get("animation-name")).toBe("home-logo-marquee-reverse");
    expect(metrics.get("inline-size")).toContain("720px");
    expect(metrics.get("flex-wrap")).toBe("wrap");
    expect(metrics.get("justify-content")).toBe("center");
    expect(
      declarations(".home-logo-metrics:has(> :nth-child(4)) .home-logo-metric").get("flex-basis")
    ).toBe("25%");
    expect(
      declarations(".home-section--logo_grid--default .home-logo-marquee").get("--home-logo-gap")
    ).toBe("var(--logo-rail-gap, 56px)");
    expect(metricValue.get("font-size")).toBe("clamp(1.55rem, 3vw, 2.35rem)");
    expect(metricValue.get("font-family")).toBe("var(--font-body)");
    expect(figmaCss).toContain("@keyframes home-logo-marquee-forward");
    expect(figmaCss).toContain("@keyframes home-logo-marquee-reverse");
    expect(figmaCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.home-logo-marquee__track\s*\{[\s\S]*?animation:\s*none/
    );
    expect(figmaCss).toContain(
      '.site-shell[data-motion-profile="off"] .home-logo-marquee__group[aria-hidden="true"]'
    );
  });

  it("adds the small physical top-left bg-blur-orb-3 accent", () => {
    const orb = declarations(".home-section.home-section--logo_grid--default::before");

    expect(orb.get("background")).toContain("radial-gradient(");
    expect(orb.get("background")).toContain("var(--color-secondary)");
    expect(orb.get("inline-size")).toBe("clamp(140px, 16vw, 250px)");
    expect(orb.get("left")).toBe("clamp(-54px, -3vw, -24px)");
    expect(orb.get("top")).toBe("-20px");
    expect(orb.get("pointer-events")).toBe("none");
  });
});
