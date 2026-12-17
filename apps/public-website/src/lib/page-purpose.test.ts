import { describe, expect, it } from "vitest";

import { hasPagePurpose, isIndexablePublicPurpose } from "./page-purpose.ts";

describe("public page purpose", () => {
  it("matches behavior independently from source-template identity", () => {
    expect(
      hasPagePurpose({ purpose: "HOME", template: { key: "custom_home_preset" } }, "HOME")
    ).toBe(true);
    expect(
      hasPagePurpose({ purpose: "HOME", template: { key: "another_home_preset" } }, "BLOG_INDEX")
    ).toBe(false);
  });

  it.each(["HOME", "BLOG_INDEX", "BLOG_POST", "FAQ"] as const)(
    "keeps %s indexable by purpose",
    (purpose) => expect(isIndexablePublicPurpose(purpose)).toBe(true)
  );

  it("keeps the hidden not-found purpose out of public route catalogues", () => {
    expect(isIndexablePublicPurpose("NOT_FOUND")).toBe(false);
  });
});
