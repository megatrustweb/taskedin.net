import { BadRequestException } from "@nestjs/common";
import { blockButtonStyles } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";
import { normalizeSectionConfig } from "./section-config-validation.js";

describe("block button style write boundary", () => {
  const config = {
    presentation: { widgetKey: "blog_listing", preset: "blogsFeatured" },
    featuredLimit: 3,
    sectionBackground: { decorations: [] }
  };
  it("preserves strict renderer settings and background independently of styles", () => {
    const current = normalizeSectionConfig("blog_listing", config);
    const buttonStyles = { cards: "main1", "card:original-2": "slideArrow" };
    expect(normalizeSectionConfig("blog_listing", { ...config, buttonStyles })).toEqual({
      ...(current as object),
      buttonStyles
    });
    expect(() =>
      normalizeSectionConfig("blog_listing", { ...config, buttonStyles, unsafe: "value" })
    ).toThrow(BadRequestException);
  });

  it.each(blockButtonStyles)(
    "accepts the portable %s style without changing the section",
    (style) => {
      const buttonStyles = { primary: style, highlighted: style, "card:stable-id": style };
      expect(normalizeSectionConfig("blog_listing", { ...config, buttonStyles })).toEqual({
        ...(normalizeSectionConfig("blog_listing", config) as object),
        buttonStyles
      });
    }
  );

  it.each([
    null,
    ["main1"],
    { primary: "red; display:none" },
    { secondary: "main3" },
    { primary: { background: "#fff" } },
    { arbitrary: "main1" },
    { constructor: "main1" },
    { "card:": "main1" },
    { "card:invalid.id": "main1" },
    Object.fromEntries(Array.from({ length: 129 }, (_, i) => [`card:${i}`, "main1"]))
  ])("rejects invalid values without echoing the input %#", (buttonStyles) => {
    try {
      normalizeSectionConfig("blog_listing", { ...config, buttonStyles });
      expect.unreachable("invalid button style accepted");
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        issues: [{ path: "config.buttonStyles" }]
      });
    }
  });
});
