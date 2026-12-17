import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import type { BlockSummary } from "../types";
import { BlocksGrid } from "./blocks-grid";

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
  usage: { pageCount: 4, templateCount: 2 },
  preview: {
    defaultContentAr: { title: "عنوان عربي" },
    defaultContentEn: { title: "English title" },
    defaultConfig: { alignment: "center" },
    catalogRevision: 3,
    schemaVersion: 1,
    renderer: { id: "renderer-1", key: "hero", schema: { type: "object" } },
    previewMedia: []
  }
};

describe("BlocksGrid", () => {
  it("renders a selectable Block preview card and its overflow action", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="system">
        <BlocksGrid
          blocks={[block]}
          onCopyKey={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onSelectionChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          previewBaseUrl="http://localhost:3000"
          selectedIds={new Set(["block-1"])}
        />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain('class="blocks-grid-card"');
    expect(markup).toContain('data-selected="true"');
    expect(markup).toContain('aria-label="Select Home Hero — Device Showcase"');
    expect(markup).toContain("Home Hero — Device Showcase");
    expect(markup).toContain("home.hero.homeHeroV2");
    expect(markup).toContain('aria-label="More actions for Home Hero — Device Showcase"');
    expect(markup).toContain('class="block-preview-thumbnail"');
    expect(markup).toContain('data-preview-source="projection"');
  });

  it("renders Arabic-first card identity and localized controls", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminColorSchemeProvider initialPreference="dark">
          <BlocksGrid
            blocks={[block]}
            onCopyKey={vi.fn()}
            onPageChange={vi.fn()}
            onPageSizeChange={vi.fn()}
            onSelectionChange={vi.fn()}
            pagination={{
              page: 1,
              pageSize: 20,
              totalItems: 1,
              totalPages: 1,
              hasPreviousPage: false,
              hasNextPage: false
            }}
            previewBaseUrl="http://localhost:3000"
            selectedIds={new Set()}
          />
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf(block.nameAr)).toBeLessThan(markup.indexOf(block.nameEn));
    expect(markup).toContain(`aria-label="تحديد ${block.nameAr}"`);
    expect(markup).toContain("قالبان");
    expect(markup).toContain("٤ صفحات");
    expect(markup).toContain("نشط");
  });
});
