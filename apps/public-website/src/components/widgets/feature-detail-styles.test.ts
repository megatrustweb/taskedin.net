import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const css = [
  "feature-detail.css",
  "feature-detail-sections.css",
  "feature-detail-responsive.css",
  "feature-detail-steps.css"
]
  .map((fileName) => readFileSync(new URL(`../../styles/${fileName}`, import.meta.url), "utf8"))
  .join("\n");
const root = postcss.parse(css);

function rules(selector: string) {
  const matches: Rule[] = [];
  root.walkRules((rule) => {
    if (rule.selector === selector) matches.push(rule);
  });
  return matches;
}

function declaration(rule: Rule | undefined, property: string) {
  return rule?.nodes.find(
    (node): node is Extract<(typeof rule.nodes)[number], { type: "decl" }> =>
      node.type === "decl" && node.prop === property
  )?.value;
}

function mediaRule(query: string, selector: string) {
  let match: Rule | undefined;
  root.walkAtRules("media", (atRule: AtRule) => {
    if (atRule.params !== query) return;
    atRule.walkRules((rule) => {
      if (rule.selector === selector) match = rule;
    });
  });
  return match;
}

describe("Feature Detail responsive styles", () => {
  it("uses the shared content width and approved section-heading scales", () => {
    const container = rules(".feature-detail-section > .section-shell__container")[0];
    expect(declaration(container, "max-inline-size")).toContain("--content-max-width");

    const heading = rules(".feature-detail-widget .cms-section-heading h2")[0];
    expect(declaration(heading, "font-size")).toContain("40px");
    const compactHeading = mediaRule(
      "(max-width: 599px)",
      ".feature-detail-widget .cms-section-heading h2"
    );
    expect(declaration(compactHeading, "font-size")).toBe("32px");

    const arabicHeading = rules('.feature-detail-widget[dir="rtl"] .cms-section-heading h2')[0];
    expect(declaration(arabicHeading, "line-height")).toBe("1.5");
  });

  it("defines every Material 3 window class and reduced-motion handling", () => {
    const queries: string[] = [];
    root.walkAtRules("media", (atRule) => {
      queries.push(atRule.params);
    });
    expect(queries).toEqual(
      expect.arrayContaining([
        "(max-width: 599px)",
        "(min-width: 600px) and (max-width: 839px)",
        "(min-width: 840px) and (max-width: 1199px)",
        "(min-width: 1200px) and (max-width: 1599px)",
        "(min-width: 1600px)",
        "(prefers-reduced-motion: reduce)"
      ])
    );
  });

  it("pauses the entire border trail only on bootstrap or an offscreen grid", () => {
    const borderRules: Rule[] = [];
    root.walkRules(/\.running-border/, (rule) => {
      borderRules.push(rule);
    });
    expect(borderRules).toHaveLength(1);
    const [pause] = borderRules;
    expect(pause.selectors.map((selector) => selector.replace(/\s+/g, " "))).toEqual([
      'html[data-motion-bootstrap]:not([data-motion-bootstrap="pending"]) .feature-detail-problem-grid:not([data-border-loop]) .running-border rect',
      '.feature-detail-problem-grid[data-border-loop="paused"] .running-border rect'
    ]);
    expect(declaration(pause, "animation-play-state")).toBe("paused");
    expect(declaration(pause, "animation")).toBeUndefined();
  });

  it("uses logical layout properties and touch-safe actions", () => {
    expect(css).toContain("padding-inline");
    expect(css).toContain("margin-inline");
    expect(css).toContain("inset-inline");
    expect(css).not.toMatch(/\b(?:margin|padding|border)-(?:left|right)\b/);

    const action = rules(".feature-detail-widget .home-widget__actions .cms-link")[0];
    expect(declaration(action, "min-block-size")).toBe("48px");
    expect(declaration(action, "max-block-size")).toBe("50px");
  });

  it("stabilizes compact Arabic hero metrics without replacing the global family", () => {
    const arabicHeroTitle = mediaRule(
      "(max-width: 599px)",
      '[lang="ar"] .feature-detail-widget.feature-detail-hero h1'
    );
    expect(declaration(arabicHeroTitle, "font-family")).toBeUndefined();
    expect(declaration(arabicHeroTitle, "min-block-size")).toBe("3.24em");
  });

  it("balances variable row sizes and keeps steps responsive to their container", () => {
    expect(css).toMatch(
      /\.feature-detail-problem-grid,\s*\.feature-detail-benefits-grid\s*\{\s*grid-template-columns:\s*repeat\(6,/
    );
    expect(css).toContain(":nth-child(3n + 2)");
    expect(css).toContain(":nth-child(3n + 4)");
    expect(declaration(rules(".feature-detail-process-list")[0], "flex-flow")).toBe("row wrap");
    expect(css).toContain("animation-timeline: view()");
    expect(declaration(rules(".feature-detail-team-grid")[0], "grid-template-columns")).toBe(
      "repeat(2, minmax(0, 1fr))"
    );
    expect(declaration(rules(".feature-detail-media-grid")[0], "justify-content")).toBe("center");
    expect(declaration(rules(".feature-detail-media-grid")[0], "--gallery-columns")).toBe("3");
    expect(css).toContain(":nth-child(5n + 1)");
    expect(declaration(rules(".feature-detail-process-step")[0], "background")).toBeUndefined();
    expect(declaration(rules(".feature-detail-related-grid")[0], "grid-template-columns")).toBe(
      "repeat(4, minmax(0, 1fr))"
    );
  });
});
