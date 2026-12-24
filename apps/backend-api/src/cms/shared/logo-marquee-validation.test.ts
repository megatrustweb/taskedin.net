import { describe, expect, it } from "vitest";
import { normalizeSectionConfig } from "./section-config-validation.js";
import { normalizeSectionContent } from "./section-content-validation.js";

describe("Logo and solution color and display settings", () => {
  it("round trips bounded spacing, image-only mode, legacy logos and custom colors", () => {
    const config = {
      presentation: { widgetKey: "logo_grid", preset: "default" },
      logoGap: 93,
      showLogoLabels: false
    };
    expect(normalizeSectionConfig("logo_grid", config)).toMatchObject(config);
    const logos = ["Existing", { tone: "coral" }, { tone: "#80c7af", mediaId: "sample" }];
    const content = { logos, metrics: [{ id: "orders", value: 341 }] };
    expect(normalizeSectionContent("logo_grid", content, content, config)).toEqual({
      contentAr: content,
      contentEn: content
    });
  });

  it("rejects unbounded, fractional or nonnumeric gaps and invalid label toggles", () => {
    for (const logoGap of [11, 161, 32.5, "40px"]) {
      expect(() => normalizeSectionConfig("logo_grid", { logoGap })).toThrow();
    }
    expect(() => normalizeSectionConfig("logo_grid", { showLogoLabels: "yes" })).toThrow();
  });

  it("keeps custom tab tones shared across locales and rejects arbitrary styles", () => {
    const config = { presentation: { widgetKey: "cards_grid", preset: "solutionTabs" } };
    const make = (tone: string) => ({ solutions: [{ id: "test", slides: [], tone }] });
    const custom = make("#3ab34C");
    expect(normalizeSectionContent("cards_grid", custom, custom, config).contentEn).toMatchObject(
      custom
    );
    expect(() => normalizeSectionContent("cards_grid", custom, make("blue"), config)).toThrow();
    for (const tone of ["orange", "#12345678", "#123456; display:none"]) {
      const item = { logos: [{ tone }] };
      expect(() => normalizeSectionContent("logo_grid", item, item, {})).toThrow();
      expect(() => normalizeSectionContent("cards_grid", make(tone), make(tone), config)).toThrow();
    }
  });
});
