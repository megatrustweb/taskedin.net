import { describe, expect, it } from "vitest";

import {
  type PolicyEditorValue,
  writePolicyLocalizedField,
  writePolicySharedDestination,
  writePolicySetting,
  writePolicySharedContentField
} from "./policy-widget-editor-state";

const value: PolicyEditorValue & { status: "ACTIVE" } = {
  config: {
    policy: {
      copyStatus: "pending",
      effectiveDate: null,
      showTableOfContents: true
    },
    presentation: { preset: "policyDocument", widgetKey: "policy_rich_text" }
  },
  contentAr: { html: "<h2>العربية</h2>" },
  contentEn: { html: "<h2>English</h2>" },
  status: "ACTIVE" as const
};

describe("policy widget editor state", () => {
  it("preserves independently authored Arabic and English documents", () => {
    const next = writePolicyLocalizedField(value, "html", "ar", "<h2>تعديل عربي</h2>");
    expect(next.contentAr.html).toBe("<h2>تعديل عربي</h2>");
    expect(next.contentEn.html).toBe("<h2>English</h2>");
    expect(next.status).toBe("ACTIVE");
  });

  it("persists date, copy status, and TOC controls without replacing presentation", () => {
    const dated = writePolicySetting(value, "effectiveDate", "2026-08-06");
    const approved = writePolicySetting(dated, "copyStatus", "approved");
    const hidden = writePolicySetting(approved, "showTableOfContents", false);
    expect(hidden.config).toMatchObject({
      policy: {
        copyStatus: "approved",
        effectiveDate: "2026-08-06",
        showTableOfContents: false
      },
      presentation: { preset: "policyDocument", widgetKey: "policy_rich_text" }
    });
  });

  it("writes shared destinations to both locales", () => {
    const next = writePolicySharedContentField(value, "actionLink", "/contact-us");
    expect(next.contentAr["actionLink"]).toBe("/contact-us");
    expect(next.contentEn["actionLink"]).toBe("/contact-us");
  });

  it("writes one managed policy destination to both locales and clears conflicts", () => {
    const next = writePolicySharedDestination(
      {
        ...value,
        contentAr: { ...value.contentAr, actionLink: "/legacy" },
        contentEn: { ...value.contentEn, actionExternalLinkKey: "legacy_link" }
      },
      { externalLinkKey: "", link: "", pageId: "contact-page" }
    );

    for (const content of [next.contentAr, next.contentEn]) {
      expect(content).toMatchObject({ actionPageId: "contact-page" });
      expect(content).not.toHaveProperty("actionLink");
      expect(content).not.toHaveProperty("actionExternalLinkKey");
    }
  });
});
