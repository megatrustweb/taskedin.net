import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { BlockListResponse, BlockSummary, BlockUsageOwner } from "../types";
import { BlockDescription, BlockFilters, BlockLabels } from "./block-metadata";
import { blockToOption, filterBlockOptions, loadActiveBlocks } from "./block-options";
import { BlockUsageCounts, BlockUsageList } from "./block-usage";

const hero: BlockSummary = {
  id: "h1",
  key: "home.hero.homeHeroV2",
  nameAr: "مقدمة بأجهزة",
  nameEn: "Device Hero",
  descriptionAr: "عرض الأجهزة",
  descriptionEn: "Device overview",
  category: "home",
  styleKey: "homeHeroV2",
  rendererDefinitionId: "renderer",
  status: "ACTIVE",
  version: 1,
  updatedAt: "2026-12-12T00:00:00.000Z",
  usage: { pageCount: 2, templateCount: 1 }
};

const other = {
  ...hero,
  id: "other",
  key: "legacy.block",
  category: "custom",
  nameAr: "مخصص",
  nameEn: "Custom"
};

describe("block catalogue", () => {
  it("loads every active picker page in order even when page boundaries change", async () => {
    const response = (page: number, items: BlockSummary[]): BlockListResponse => ({
      categories: ["home", "custom"],
      items,
      pagination: {
        page,
        pageSize: 100,
        totalPages: 2,
        totalItems: 101,
        hasNextPage: page === 1,
        hasPreviousPage: page > 1
      }
    });
    const listBlocks = vi
      .fn()
      .mockResolvedValueOnce(response(1, [hero]))
      .mockResolvedValueOnce(response(2, [hero, other]));
    expect(await loadActiveBlocks({ listBlocks })).toEqual([hero, other]);
    expect(listBlocks).toHaveBeenNthCalledWith(2, "?status=ACTIVE&page=2&pageSize=100");
  });

  it.each(["device showcase", "عرض الجهاز", "Device Hero", "مقدمة", "homeHeroV2"])(
    "combines current and previous names with design and source filters (%s)",
    (needle) => {
      const options = [hero, other].map(blockToOption);
      expect(filterBlockOptions(options, "home", "hero", needle)).toEqual([options[0]]);
      expect(filterBlockOptions(options, "custom", "hero", needle)).toEqual([]);
      expect(filterBlockOptions(options, "home", "media", needle)).toEqual([]);
      expect(filterBlockOptions(options, "", "", "legacy.block")).toEqual([options[1]]);
    }
  );

  it.each(["ar", "en"] as const)(
    "renders independent localized labels, descriptions and usage actions in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <BlockFilters
            categories={["home", "custom"]}
            category=""
            family=""
            onCategory={vi.fn()}
            onFamily={vi.fn()}
          />
          <BlockDescription block={hero} />
          <BlockLabels block={hero} />
          <BlockLabels block={{ key: "unknown", category: "legacySource" }} />
          <BlockUsageCounts block={hero} actions={{ pages: vi.fn() }} />
        </AdminI18nTestProvider>
      );
      expect(markup).toContain(locale === "ar" ? "جميع التصميمات" : "All designs");
      expect(markup).toContain(locale === "ar" ? "جميع أنواع الصفحات" : "All page types");
      expect(markup).toContain(locale === "ar" ? "المقدمات" : "Heroes &amp; Introductions");
      expect(markup).toContain(locale === "ar" ? "عرض الأجهزة" : "Device overview");
      expect(markup).toContain("legacySource");
      expect(markup.match(/aria-haspopup="dialog"/gu)).toHaveLength(1);
      expect(markup).toContain(
        locale === "ar" ? "الصفحات التي تستخدم مقدمة بأجهزة" : "Pages using Device Hero"
      );
    }
  );

  it("does not expose usage buttons for empty counts", () => {
    const markup = renderToStaticMarkup(
      <BlockUsageCounts
        block={{ ...hero, usage: { pageCount: 0, templateCount: 0 } }}
        actions={{ pages: vi.fn(), templates: vi.fn() }}
      />
    );
    expect(markup).not.toContain("<button");
  });

  it.each(["ar", "en"] as const)(
    "links owners to the right scope and shows visible and hidden placements in %s",
    (locale) => {
      const owner: BlockUsageOwner = {
        id: "p1",
        titleAr: "عنوان القسم",
        titleEn: "Owner title",
        purpose: "HOME",
        status: "DRAFT",
        active: 1,
        hidden: 2
      };
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <BlockUsageList
            kind="pages"
            owners={[
              owner,
              { ...owner, id: "p2", purpose: "BLOG_POST" },
              { ...owner, id: "p3", purpose: "FEATURE_DETAIL" }
            ]}
          />
          <BlockUsageList kind="templates" owners={[{ ...owner, id: "t1", status: "ARCHIVED" }]} />
        </AdminI18nTestProvider>
      );
      for (const href of ["/pages/p1", "/blogs/p2", "/features/p3", "/pages/templates/t1"]) {
        expect(markup).toContain(`href="${href}"`);
      }
      expect(markup).toContain(locale === "ar" ? "مخفي ٢" : "Hidden 2");
      expect(markup).toContain(locale === "ar" ? "ظاهر ١" : "Visible 1");
    }
  );
});
