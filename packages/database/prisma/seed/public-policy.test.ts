import { describe, expect, it } from "vitest";

import {
  buildPublicPolicySeed,
  isUntouchedLegacyPolicyComposition,
  publicPolicyPageSeeds,
  publicPolicySeoByPageKey,
  publicPolicyWidgetKeys
} from "./public-policy.ts";

const legacyHtml = "<p>TBD legal content. Local development placeholder.</p>";

function legacyComposition(titleAr = "سياسة الخصوصية", titleEn = "Privacy Policy") {
  return {
    pageStatus: "PUBLISHED",
    titleAr,
    titleEn,
    widgets: [
      {
        key: "inner_hero",
        ordering: 0,
        status: "ACTIVE",
        contentAr: { title: titleAr },
        contentEn: { title: titleEn },
        config: { localPlaceholder: true }
      },
      {
        key: "policy_rich_text",
        ordering: 1,
        status: "ACTIVE",
        contentAr: { html: legacyHtml },
        contentEn: { html: legacyHtml },
        config: { localPlaceholder: true }
      }
    ]
  };
}

describe("public Policy seed", () => {
  it("builds the same four-section policy archetype for every policy route", () => {
    for (const page of publicPolicyPageSeeds) {
      const widgets = buildPublicPolicySeed(page.pageKey);
      expect(widgets.map((widget) => widget.key)).toEqual(publicPolicyWidgetKeys);
      expect(widgets.map((widget) => widget.ordering)).toEqual([0, 1, 2, 3]);
      expect(widgets[0]?.config).toMatchObject({
        policy: { effectiveDate: null, lastUpdatedDate: null },
        presentation: { preset: "policyHero" }
      });
      expect(widgets[1]?.config).toMatchObject({
        policy: { copyStatus: "pending", showTableOfContents: true },
        presentation: { preset: "policyDocument" }
      });
      expect(widgets[2]?.contentAr.cards).toHaveLength(4);
      expect(widgets[2]?.contentEn.cards).toHaveLength(4);
      expect(JSON.stringify(widgets)).not.toContain("cookie");
    }
  });

  it("keeps bilingual product guidance under review with no placeholder sections", () => {
    for (const { pageKey } of publicPolicyPageSeeds) {
      const sectionCount = pageKey === "delivery-policy" ? 2 : 8;
      expect(JSON.stringify(publicPolicySeoByPageKey[pageKey])).not.toMatch(/TBD|placeholder/i);
      const widgets = buildPublicPolicySeed(pageKey);
      expect(JSON.stringify(widgets)).not.toMatch(/TBD|CMS|non-binding placeholder|عنصر نائب/i);
      expect(widgets[0]?.contentAr.missingDateLabel).toBe("قيد المراجعة");
      expect(widgets[0]?.contentEn.missingDateLabel).toBe("Under review");
      const cards = [widgets[2]?.contentAr.cards, widgets[2]?.contentEn.cards];
      expect(JSON.stringify(cards)).not.toMatch(/published|publication state|المنشورة|حالة نشر/i);
      expect(widgets[1]?.contentAr.html).not.toBe(widgets[1]?.contentEn.html);
      for (const doc of [widgets[1]?.contentAr, widgets[1]?.contentEn]) {
        expect(String(doc?.html).match(/<h2>/g)).toHaveLength(sectionCount);
        expect(String(doc?.html).match(/<p>/g)).toHaveLength(sectionCount);
      }
      expect(widgets[1]?.config.policy).toMatchObject({ copyStatus: "pending" });
    }
  });

  it("migrates only the exact active and published legacy signature", () => {
    expect(isUntouchedLegacyPolicyComposition(legacyComposition())).toBe(true);

    const editedBody = legacyComposition();
    editedBody.widgets[1]!.contentEn = { html: "<p>Edited</p>" };
    expect(isUntouchedLegacyPolicyComposition(editedBody)).toBe(false);

    const editedOrder = legacyComposition();
    editedOrder.widgets[1]!.ordering = 2;
    expect(isUntouchedLegacyPolicyComposition(editedOrder)).toBe(false);

    const editedConfig = legacyComposition();
    editedConfig.widgets[0]!.config = { localPlaceholder: false };
    expect(isUntouchedLegacyPolicyComposition(editedConfig)).toBe(false);

    const editedStatus = legacyComposition();
    editedStatus.pageStatus = "DRAFT";
    expect(isUntouchedLegacyPolicyComposition(editedStatus)).toBe(false);
  });
});
