import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { BlocksTable } from "./blocks-table";
import type { BlockSummary } from "../types";

const block: BlockSummary = {
  id: "block-1",
  key: "home.hero.homeHeroV2",
  nameAr: "واجهة الرئيسية — عرض الجهاز",
  nameEn: "Home Hero — Device Showcase",
  descriptionAr: "الوصف",
  descriptionEn: "Description",
  category: "hero",
  styleKey: "homeHeroV2",
  status: "ACTIVE",
  version: 3,
  updatedAt: "2026-08-28T08:00:00.000Z",
  rendererDefinitionId: "renderer-1",
  renderer: { key: "hero" },
  usage: { pageCount: 4, templateCount: 2 }
};

describe("BlocksTable", () => {
  it("renders the complete Block identity and Edit action without Add or Delete actions", () => {
    const markup = renderToStaticMarkup(
      <BlocksTable
        blocks={[block]}
        isLoading={false}
        onCopyKey={() => undefined}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        onSelectionChange={() => undefined}
        pagination={{
          page: 1,
          pageSize: 20,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        }}
        selectedIds={new Set(["block-1"])}
      />
    );

    expect(markup).toContain("Home Hero — Device Showcase");
    expect(markup).toContain("واجهة الرئيسية — عرض الجهاز");
    expect(markup).toContain("homeHeroV2");
    expect(markup).toContain("hero");
    expect(markup).toContain("2 Templates");
    expect(markup).toContain("4 Pages");
    expect(markup).toContain("Active");
    expect(markup).toContain('href="/pages/blocks/block-1"');
    expect(markup).toContain('aria-label="Select row 1"');
    expect(markup).toContain('data-selected="true"');
    expect(markup.indexOf('aria-label="Edit Home Hero — Device Showcase"')).toBeLessThan(
      markup.indexOf('aria-label="More actions for Home Hero — Device Showcase"')
    );
    expect(markup).toContain("28 Aug 2026");
    expect(markup).not.toContain("Add Block");
    expect(markup).not.toContain("Delete Block");
  });

  it("renders Arabic-first identity, localized counts, status, and row actions in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <BlocksTable
          blocks={[block]}
          isLoading={false}
          onCopyKey={() => undefined}
          onPageChange={() => undefined}
          onPageSizeChange={() => undefined}
          onSelectionChange={() => undefined}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          selectedIds={new Set(["block-1"])}
        />
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf(block.nameAr)).toBeLessThan(markup.indexOf(block.nameEn));
    expect(markup).toContain("قالبان");
    expect(markup).toContain("٤ صفحات");
    expect(markup).toContain("نشط");
    expect(markup).toContain('aria-label="تحديد الصف ١"');
    expect(markup).toContain(`aria-label="تعديل ${block.nameAr}"`);
  });
});
