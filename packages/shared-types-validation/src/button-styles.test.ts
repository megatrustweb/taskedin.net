import { describe, expect, it } from "vitest";
import { blockButtonStyle, defaultBlockButtonStyle, isBlockButtonStyles } from "./button-styles.js";

describe("Home action defaults", () => {
  it("selects the same design for each instance without mutating the snapshot", () => {
    const presentation = { widgetKey: "hero", preset: "homeHeroV2" };
    const config = Object.freeze({ presentation });
    expect(defaultBlockButtonStyle("hero", "homeHeroV2", "primary")).toBe("heroPrimary");
    expect(defaultBlockButtonStyle("hero", "homeHeroV2", "secondary")).toBe("heroSecondary");
    expect(defaultBlockButtonStyle("hero", "policyHero", "primary")).toBeUndefined();
    expect(blockButtonStyle(config, "primary")).toBeUndefined();
    expect(
      blockButtonStyle({ ...config, buttonStyles: { primary: "headerPrimary" } }, "primary")
    ).toBe("headerPrimary");
  });

  it("lets an individual card restore its own native design above a shared override", () => {
    const config = {
      presentation: { widgetKey: "cards_grid", preset: "featuresWheelV2" },
      buttonStyles: { cards: "headerOutline", "card:a": "wheelAction", "card:b": "orbitArrow" }
    };
    expect(blockButtonStyle(config, "card:a")).toBeUndefined();
    expect(blockButtonStyle(config, "card:b")).toBe("orbitArrow");
    expect(blockButtonStyle(config, "card:c")).toBe("headerOutline");
    expect(blockButtonStyle(config, "terminal")).toBeUndefined();
  });

  it("supports the original quote choice and individual highlighted plan selection", () => {
    const presentation = { widgetKey: "pricing_teaser", preset: "default" };
    const buttonStyles = { quote: "planAction" };
    expect(blockButtonStyle({ presentation, buttonStyles }, "highlighted")).toBe("planAction");
    expect(
      blockButtonStyle(
        { presentation, buttonStyles: { ...buttonStyles, highlighted: "planHighlight" } },
        "highlighted"
      )
    ).toBeUndefined();
    expect(isBlockButtonStyles({ highlighted: "not-a-preset" })).toBe(false);
  });
});
