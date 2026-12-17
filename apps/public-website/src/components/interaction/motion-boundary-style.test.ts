import { describe, expect, it } from "vitest";

import { applyMotionBoundaryStyle } from "./motion-boundary-style";

describe("motion boundary resolved style", () => {
  it("uses only the shared reveal variables for ordinary sections", () => {
    const declaration = { cssText: "" };
    applyMotionBoundaryStyle(declaration, { durationScale: 0.5, maxTranslationPx: 17.5 }, false);
    expect(declaration.cssText.split(";")).toHaveLength(4);
    expect(declaration.cssText).not.toContain("--hero-");
    expect(declaration.cssText).toContain("--motion-boundary-translation:6px");
    expect(declaration.cssText).toContain("--motion-section-duration:325ms");
  });

  it("applies every resolved variable through one style declaration mutation", () => {
    let cssText = "";
    let writes = 0;
    const declaration = {
      get cssText() {
        return cssText;
      },
      set cssText(value: string) {
        writes += 1;
        cssText = value;
      }
    } as CSSStyleDeclaration;

    applyMotionBoundaryStyle(declaration, {
      durationScale: 0.5,
      maxTranslationPx: 17.5
    });

    expect(writes).toBe(1);
    expect(cssText.split(";")).toHaveLength(22);
    expect(cssText).toContain("--hero-badge-duration:325ms");
    expect(cssText).toContain("--hero-media-y:17.5px");
    expect(cssText).toContain("--motion-boundary-translation:6px");
    expect(cssText).toContain("--motion-section-duration:325ms");
  });
});
