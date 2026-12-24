import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { OrderedCategoryFields } from "./feature-category-filters";
import { getWidgetEditorFields } from "./registry-core";

describe("directory block editors", () => {
  it.each(["en", "ar"] as const)(
    "uses category names and preserves the saved %s filter order",
    (locale) => {
      const categories = [
        { id: "one", nameAr: "المهام", nameEn: "Tasks", slugAr: "a", slugEn: "b", ordering: 1 },
        { id: "two", nameAr: "الفريق", nameEn: "Team", slugAr: "c", slugEn: "d", ordering: 2 }
      ];
      const render = (filterCategoryIds: string[]) =>
        renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <OrderedCategoryFields
              categories={categories}
              value={{
                config: { filterCategoryIds },
                contentAr: {},
                contentEn: {},
                status: "ACTIVE"
              }}
              onChange={vi.fn()}
            />
          </AdminI18nTestProvider>
        );
      const markup = render(["two", "one", "missing-id"]);
      expect(markup).toMatch(locale === "ar" ? /الفريق.*المهام/s : /Team.*Tasks/s);
      expect(markup).toContain(locale === "ar" ? "تصنيف غير متاح" : "Unavailable category");
      expect(markup).not.toContain("missing-id");
      expect(markup).not.toContain('value="one"');
      expect(render([])).toContain(locale === "ar" ? "بترتيبها الافتراضي" : "default order");
      expect(render(["two"])).toContain('value="one"');
    }
  );

  it("exposes only fields displayed by the index renderers", () => {
    const keys = (key: string, preset: string) =>
      getWidgetEditorFields(key, preset).map((field) => field.key);
    expect(keys("feature_listing", "featuresIndexGrid")).toEqual([
      "title",
      "description",
      "showCardIcon",
      "showCardTitle",
      "showCardCategory",
      "showCardDescription",
      "showCardImage",
      "showCardButton",
      "filterLabel",
      "searchLabel",
      "allLabel",
      "learnMoreLabel",
      "emptyStateLabel"
    ]);
    for (const preset of ["featuresIndex", "blogsIndexCta"]) {
      expect(keys("cta_banner", preset)).toEqual([
        "title",
        "description",
        "supportNote",
        "primaryCta",
        "secondaryCta"
      ]);
    }
    expect(keys("inner_hero", "featuresIndexHero")).toContain("exploreLabel");
    expect(getWidgetEditorFields("inner_hero", "featuresIndexHero")).toContainEqual(
      expect.objectContaining({ key: "showBreadcrumbs", defaultValue: true, tab: "content" })
    );
    expect(keys("inner_hero", "featuresIndexHero")).not.toContain("backgroundMediaId");
    expect(keys("inner_hero", "blogsIndexHero")).not.toContain("showBreadcrumbs");
  });
});
