import { describe, expect, it } from "vitest";
import { compactFamilyStyles } from "./compact-family-styles.mjs";

describe("public family stylesheet delivery", () => {
  it("removes only structural whitespace and preserves media and selector order", () => {
    const css = `@media (width < 600px) {
      .hero :focus-visible {
        outline: 2px solid currentColor;
      }
      .hero:focus-visible {
        margin: calc(100% - 1px);
      }
    }`;
    expect(compactFamilyStyles(css)).toBe(
      "@media (width < 600px){.hero :focus-visible{outline:2px solid currentColor;}" +
        ".hero:focus-visible{margin:calc(100% - 1px);}}"
    );
  });

  it("retains comments, quoted text, custom property tokens and empty fallbacks", () => {
    const css = `/*! notice */
    .title {
      --empty: ;
      --title: "a  b";
      content: var(--title, "x ; y");
    }`;
    const result = compactFamilyStyles(css);
    expect(result).toBe(
      '/*! notice */.title{--empty: ;--title: "a  b";content:var(--title, "x ; y");}'
    );
    expect(compactFamilyStyles(result)).toBe(result);
  });
});

it("guards the target of shared component rules without affecting keyframes or pseudo elements", () => {
  const css = compactFamilyStyles(
    '@media(width>600px){[dir="rtl"] .cms-link::after,.item:is(.x,.y){display:grid}}@keyframes a{to{opacity:1}}',
    "about"
  );
  expect(css).toContain(".cms-link:where(.about-section,.about-section *)::after");
  expect(css).toContain(".item:is(.x,.y):where(.about-section,.about-section *)");
  expect(css).toContain("@keyframes a{to{opacity:1}}");
  expect(() => compactFamilyStyles(".x{}", "new-family")).toThrow("Missing public CSS owner");
});

it("retains a nested outer motion condition and scopes only the inner target", () => {
  const css = compactFamilyStyles(
    '.site-shell:not([data-motion-profile="off"]){.cms-link:hover{translate:0 -2px}}',
    "features"
  );
  expect(css).toContain(
    '.site-shell:not([data-motion-profile="off"]){.cms-link:hover:where(.features-index-section,.features-index-section *)'
  );
});
