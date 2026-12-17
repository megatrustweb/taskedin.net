import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { normalizeSectionConfig } from "./section-config-validation.js";

const sectionBackground = {
  version: 1,
  fill: {
    type: "linear",
    angle: 120,
    stops: [
      { color: "#71509c", position: 10 },
      { color: "#6ebbb9", position: 95 }
    ]
  },
  decorations: [{ kind: "sineGrid", color: "#ffffff", scale: 150, opacity: 14, animated: true }]
};
const examples: [string, Record<string, unknown>][] = [
  ["status_message", {}],
  ["our_platforms", {}],
  ["blog_post_content", { showToc: false, author: "Author" }],
  [
    "blog_listing",
    { presentation: { widgetKey: "blog_listing", preset: "blogsFeatured" }, featuredLimit: 3 }
  ],
  ["inner_hero", { showBreadcrumbs: true }],
  [
    "cards_grid",
    { presentation: { widgetKey: "cards_grid", preset: "default", background: "soft" } }
  ]
];

describe("Section background persistence", () => {
  it.each(examples)("preserves renderer data and layered style for %s", (renderer, config) => {
    const current = normalizeSectionConfig(renderer, config);
    const next = normalizeSectionConfig(renderer, { ...config, sectionBackground });
    expect(next).toEqual({ ...(current as object), sectionBackground });
    expect(
      normalizeSectionConfig(renderer, { ...config, sectionBackground: { decorations: [] } })
    ).toMatchObject({ sectionBackground: { decorations: [] } });
  });

  it.each(examples)(
    "rejects unsafe paint on %s independently of its settings",
    (renderer, config) => {
      const bad = { ...sectionBackground, fill: { type: "solid", color: "red; display:none" } };
      try {
        normalizeSectionConfig(renderer, { ...config, sectionBackground: bad });
        throw new Error("Untrusted paint accepted");
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse();
        expect(response).toMatchObject({ issues: [{ path: "config.sectionBackground" }] });
        expect(JSON.stringify(response)).not.toContain("display:none");
      }
    }
  );
  it("does not loosen the strict renderer schemas", () => {
    expect(() =>
      normalizeSectionConfig("blog_post_content", { sectionBackground, unknown: true })
    ).toThrow(BadRequestException);
    expect(() => normalizeSectionConfig("custom_code", { sectionBackground })).toThrow(
      BadRequestException
    );
  });
});
