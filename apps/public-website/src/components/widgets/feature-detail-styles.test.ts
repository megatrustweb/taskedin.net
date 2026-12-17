import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const css = ["feature-detail.css", "feature-detail-sections.css", "feature-detail-responsive.css"]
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

  it("matches the approved desktop card and workflow grids", () => {
    expect(declaration(rules(".feature-detail-problem-grid")[0], "grid-template-columns")).toBe(
      "repeat(6, minmax(0, 1fr))"
    );
    expect(
      declaration(rules(".feature-detail-problem-card:nth-child(-n + 2)")[0], "grid-column")
    ).toBe("span 3");
    expect(
      declaration(rules(".feature-detail-problem-card:nth-child(n + 3)")[0], "grid-column")
    ).toBe("span 2");
    expect(declaration(rules(".feature-detail-process-list")[0], "grid-template-columns")).toBe(
      "repeat(5, minmax(0, 1fr))"
    );
    expect(declaration(rules(".feature-detail-benefits-grid")[0], "grid-template-columns")).toBe(
      "repeat(3, minmax(0, 1fr))"
    );
    expect(declaration(rules(".feature-detail-team-grid")[0], "grid-template-columns")).toBe(
      "repeat(2, minmax(0, 1fr))"
    );
    expect(declaration(rules(".feature-detail-media-grid")[0], "grid-template-columns")).toBe(
      "repeat(3, minmax(0, 1fr))"
    );
    expect(declaration(rules(".feature-detail-related-grid")[0], "grid-template-columns")).toBe(
      "repeat(4, minmax(0, 1fr))"
    );
  });
});
