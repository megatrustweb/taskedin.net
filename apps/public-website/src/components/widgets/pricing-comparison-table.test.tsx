import type {
  ComparisonGroup,
  PublicPricingModule,
  PublicPricingPlan
} from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { JsonObject } from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import { bootstrap, collections, page } from "./pricing-page-test-fixtures";

const tasks = collections.pricing.plans[0]!.modules[0]!;
const row = collections.pricing.comparisonRows[0]!;

function comparison(
  language: "ar" | "en",
  modules: PublicPricingModule[],
  labelEn = "Tasks and assignments",
  labelAr = "المهام والإسناد",
  config: JsonObject = {},
  plans: PublicPricingPlan[] = collections.pricing.plans,
  preview = false
) {
  const source = page();
  const pricing = {
    ...collections.pricing,
    plans,
    modules,
    comparisonRows: [{ ...row, labelEn, labelAr }]
  };
  const widgets = source.widgets?.filter(
    (item) => item.widgetDefinition?.key === "comparison_table"
  );
  for (const item of widgets ?? []) item.config = { ...(item.config as JsonObject), ...config };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={{ ...collections, pricing }}
      language={language}
      page={{ ...source, widgets }}
      preview={preview ? { kind: "composition" } : undefined}
    />
  );
}

it("uses the plan's contact route unless an explicit comparison link overrides it", () => {
  const pro = collections.pricing.plans[1]!;
  const offer: PublicPricingPlan = {
    ...pro,
    ctaExternalLinkKey: null,
    ctaLabelEn: "Purchase order",
    showTrialButton: true,
    details: { ...pro.details, ctaContactPage: true }
  };
  const footer = (config: JsonObject) =>
    comparison("en", [], undefined, undefined, config, [offer]).split("<tfoot>")[1]!;
  const normal = footer({});
  expect(normal).toContain("Purchase order");
  expect(normal).toContain('href="/en/team/get-in-touch"');
  expect(normal).not.toContain("data-plan-trial");
  const custom = footer({ comparisonColumns: { [offer.id]: { externalLinkKey: "subscription" } } });
  expect(custom).toContain('href="https://example.test/subscribe"');
  expect(custom).not.toContain("get-in-touch");
});

describe("Comparison row artwork", () => {
  it.each(["en", "ar"] as const)(
    "keeps the authored %s label and cells beside managed media",
    (language) => {
      const html = comparison(language, [tasks]);
      expect(html).toContain('data-media-id="tasks-icon"');
      expect(html).toContain(language === "ar" ? "المهام والإسناد" : "Tasks and assignments");
      expect(html).toContain(language === "ar" ? "توضيح" : "Explanation");
      expect(html).toContain(language === "ar" ? "قيد الاعتماد" : "Not available");
      expect(html).toContain(`aria-label="${language === "ar" ? "مشمول" : "Included"}"`);
    }
  );

  it("honors an exact custom Arabic module label without needing an English alias", () => {
    const module = { ...tasks, nameAr: "الأرشيف", nameEn: "Records" };
    const html = comparison("ar", [module], "Archive", "الأرشيف");
    expect(html).toContain('data-media-id="tasks-icon"');
    expect(html).toContain("الأرشيف");
  });

  it("keeps the feature icon when media is missing or the match is ambiguous", () => {
    for (const modules of [
      [{ ...tasks, iconMediaId: "absent" }],
      [tasks, { ...tasks, id: "duplicate" }]
    ]) {
      const html = comparison("en", modules);
      expect(html).not.toContain('data-media-id="tasks-icon"');
      expect(html).toContain("lucide-list-checks");
    }
  });

  it("never assumes a row is related to a module in the same position", () => {
    const html = comparison("en", [tasks], "Workspaces", "مساحات العمل");
    expect(html).not.toContain('data-media-id="tasks-icon"');
    expect(html).toContain("lucide-boxes");
  });

  it("withholds the image if each language matches a different module", () => {
    const archive = { ...tasks, id: "archive", nameAr: "الأرشيف", nameEn: "Archive" };
    const html = comparison("ar", [tasks, archive], "Tasks", "الأرشيف");
    expect(html).not.toContain('data-media-id="tasks-icon"');
    expect(html).toContain("الأرشيف");
  });
});

describe("Section-owned comparison", () => {
  const module = { ...tasks, linkUrl: "https://example.test/modules/tasks" };
  const groups: ComparisonGroup[] = [
    {
      id: "team",
      labelAr: "عنوان",
      labelEn: "Heading",
      moduleId: module.id,
      rows: [
        {
          id: "seat",
          featureId: "feature",
          labelAr: "المقاعد",
          labelEn: "Seats",
          tooltipEn: "Up to",
          cells: {
            "plan-starter": { kind: "number", value: 0, suffixEn: "seats" },
            "plan-growth": { kind: "text", ar: "بلا حدود", en: "Unlimited" }
          }
        },
        { id: "secret", labelAr: "مخفي", labelEn: "Hidden row", hidden: true, cells: {} }
      ]
    }
  ];
  const settings = {
    selectedPlanIds: ["plan-growth", "plan-starter"],
    comparisonGroups: groups,
    comparisonColumns: {
      "plan-growth": { labelEn: "Plus", ctaEn: "Start now", externalLinkKey: "free_trial" },
      "plan-starter": { showAction: false }
    }
  };
  it.each(["ar", "en"] as const)(
    "renders module and feature artwork at the display size and keeps one cell per plan in %s",
    (language) => {
      const cells = {
        "plan-growth": { kind: "included" },
        "plan-starter": { kind: "unavailable" }
      };
      const rows = [{ ...groups[0]!.rows[0]!, iconMediaId: "tasks-icon", cells }];
      const html = comparison(language, [module], undefined, undefined, {
        ...settings,
        comparisonGroups: [{ ...groups[0], rows }]
      });
      const body = html.split("<tbody")[1]!.split("</tbody>")[0]!;
      expect(body.match(/data-media-id="tasks-icon"/g)).toHaveLength(2);
      expect(body.match(/<td\b/g)).toHaveLength(2);
      expect(body).toContain(language === "ar" ? 'aria-label="مشمول"' : 'aria-label="Included"');
      expect(body).toContain(
        language === "ar" ? 'aria-label="غير متاح"' : 'aria-label="Unavailable"'
      );
      expect(body.match(/sizes="32px"/g)).toHaveLength(2);
    }
  );
  it("retains completed manual icons and rows during editing without accepting incomplete public content", () => {
    const group: ComparisonGroup = {
      id: "manual",
      labelEn: "Heading",
      labelAr: "عنوان",
      iconKey: "clock",
      rows: [
        { id: "complete", labelEn: "Seats", labelAr: "مقاعد", iconKey: "users", cells: {} },
        { id: "incomplete", labelEn: "", labelAr: "", cells: {} }
      ]
    };
    const config = { comparisonGroups: [group, { id: "new", labelEn: "", labelAr: "", rows: [] }] };
    const markup = comparison("en", [], undefined, undefined, config, undefined, true);
    expect(markup).toContain("Seats");
    expect(markup).toContain("lucide-clock");
    expect(markup).toContain("lucide-users");
    expect(markup.split("</tbody>")[0]?.match(/scope="row"/g)).toHaveLength(1);
    expect(comparison("en", [], undefined, undefined, config)).not.toContain("Seats");
  });

  it("orders selected columns, displays the linked module, overrides actions and preserves a numeric zero", () => {
    const html = comparison("en", [module], undefined, undefined, settings);
    expect(html).toMatch(/Plus[\s\S]*Plan 1[\s\S]*Seats[\s\S]*Unlimited[\s\S]*0 seats/);
    expect(html).toContain('href="https://example.test/modules/tasks"');
    expect(html).toContain('data-media-id="tasks-icon"');
    expect(html).not.toMatch(/Plan 3|Hidden row|Tasks and assignments/);
    expect(html).toContain("Up to");
    const footer = html.split("<tfoot>")[1]!;
    expect(footer).toContain("Next step");
    expect(footer).toContain("Start now");
    expect(footer).toContain('href="https://example.test/trial"');
    expect(footer).not.toContain("subscribe");
  });
  it("uses authored Arabic content without drawing disabled artwork or actions", () => {
    const html = comparison("ar", [module], undefined, undefined, {
      ...settings,
      showComparisonIcons: false,
      showComparisonActions: false
    });
    expect(html).toContain("بلا حدود");
    expect(html).toContain("المقاعد");
    expect(html).not.toMatch(/<tfoot>|tasks-icon|Up to|Unlimited/);
  });
  it("does not restore legacy rows after removing all groups, hiding them or deleting a module", () => {
    for (const comparisonGroups of [[], groups, [{ ...groups[0]!, hidden: true }]]) {
      expect(
        comparison("en", comparisonGroups === groups ? [] : [module], undefined, undefined, {
          comparisonGroups
        })
      ).not.toContain("<table");
    }
  });
});
