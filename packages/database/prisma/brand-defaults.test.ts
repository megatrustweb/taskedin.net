import { describe, expect, it } from "vitest";
import { taskedinBrandDefaults } from "./brand-defaults.js";

describe("taskedinBrandDefaults", () => {
  it("uses the approved Taskedin Admin identity values", () => {
    expect(taskedinBrandDefaults).toEqual({
      brandNameAr: "تاسكدين",
      brandNameEn: "Taskedin",
      primaryColor: "#71509c",
      secondaryColor: "#6ebbb9",
      accentColor: "#6ebbb9",
      backgroundColor: "#ffffff",
      textColor: "#25212a",
      fontFamily: "Inter",
      buttonRadius: "6px"
    });
  });

  it("is immutable so seed consumers cannot change shared defaults", () => {
    expect(Object.isFrozen(taskedinBrandDefaults)).toBe(true);
  });
});
