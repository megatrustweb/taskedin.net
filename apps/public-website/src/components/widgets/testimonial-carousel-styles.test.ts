import { readStylesheet } from "../../styles/read-stylesheet";

import { describe, expect, it } from "vitest";

const stylesUrl = new URL("../../styles/home-figma.css", import.meta.url);
const css = readStylesheet(stylesUrl);

describe("Home testimonial carousel presentation", () => {
  it("keeps a responsive one, two, and three-card rail", () => {
    expect(css).toContain("grid-auto-columns: 100%");
    expect(css).toContain("grid-auto-flow: column");
    expect(css).toContain("grid-template-columns: none");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("grid-auto-columns: calc((100% - 20px) / 2)");
    expect(css).toContain("grid-auto-columns: calc((100% - (2 * clamp(22px, 2vw, 30px))) / 3)");
    expect(css).toContain("--carousel-alignment-inset: 28px");
    expect(css).toContain("padding-block: 28px 44px");
    expect(css).toContain("padding-inline: var(--carousel-alignment-inset)");
  });

  it("hides scrollbar chrome while retaining a scrollable, shadow-safe rail", () => {
    expect(css).toContain("scrollbar-width: none");
    expect(css).toContain(".home-testimonials .home-card-rail::-webkit-scrollbar");
    expect(css).toContain("overscroll-behavior-inline: contain");
    expect(css).toContain("box-shadow: var(--shadow-card)");
    expect(css).toContain("box-shadow: var(--shadow-floating)");
  });

  it("uses animated active dots and direction-aware arrow feedback", () => {
    expect(css).toContain("@keyframes home-testimonial-dot-arrive");
    expect(css).toContain('[data-carousel-control="previous"]:hover');
    expect(css).toContain('[data-carousel-control="next"]:hover');
    expect(css).toContain('.home-carousel__page[aria-current="true"]::before');
  });

  it("removes testimonial decoration motion for reduced and disabled motion", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.home-testimonial-card[\s\S]*?animation: none;/
    );
    expect(css).toContain('.site-shell[data-motion-profile="off"] .home-testimonial-card');
  });
});
