import { describe, expect, it } from "vitest";

import {
  modeAfterStructuralMutation,
  pageCompositionModeSchema,
  pagePurposeSchema,
  structuralCompositionMutationSchema,
  templateApplicationModeSchema
} from "./page-composition.ts";

describe("page composition contracts", () => {
  it.each([
    "HOME",
    "STANDARD",
    "ABOUT",
    "FEATURES_INDEX",
    "FEATURE_DETAIL",
    "BLOG_INDEX",
    "BLOG_POST",
    "PRICING",
    "CONTACT",
    "FAQ",
    "ONBOARDING",
    "POLICY",
    "NOT_FOUND"
  ])("accepts the %s page purpose", (purpose) => {
    expect(pagePurposeSchema.parse(purpose)).toBe(purpose);
  });

  it("rejects unknown purposes and composition modes", () => {
    expect(pagePurposeSchema.safeParse("LANDING").success).toBe(false);
    expect(pageCompositionModeSchema.safeParse("TEMPLATE").success).toBe(true);
    expect(pageCompositionModeSchema.safeParse("CUSTOM").success).toBe(true);
    expect(pageCompositionModeSchema.safeParse("DETACHED").success).toBe(false);
  });

  it.each(["ADD", "APPEND_TEMPLATE", "DUPLICATE", "DELETE", "REORDER", "HIDE", "RESTORE"])(
    "marks %s as a structural mutation",
    (action) => {
      expect(structuralCompositionMutationSchema.parse(action)).toBe(action);
      expect(modeAfterStructuralMutation("TEMPLATE")).toBe("CUSTOM");
      expect(modeAfterStructuralMutation("CUSTOM")).toBe("CUSTOM");
    }
  );

  it("keeps replace and append as the only template application modes", () => {
    expect(templateApplicationModeSchema.parse("REPLACE")).toBe("REPLACE");
    expect(templateApplicationModeSchema.parse("APPEND")).toBe("APPEND");
    expect(templateApplicationModeSchema.safeParse("MERGE").success).toBe(false);
  });
});
