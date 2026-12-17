import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { BlockPickerActions } from "./block-picker-actions";
import {
  BlockPickerDialog,
  orderedSelectedBlockIds,
  toggleBlockSelection
} from "./block-picker-dialog";
import type { BlockOption } from "./types";

const blocks: BlockOption[] = [
  {
    id: "block-1",
    key: "home.hero",
    nameAr: "واجهة",
    nameEn: "Home Hero",
    category: "hero",
    rendererKey: "hero"
  },
  {
    id: "block-2",
    key: "home.features",
    nameAr: "المميزات",
    nameEn: "Features",
    category: "content",
    rendererKey: "features"
  }
];

describe("BlockPickerDialog", () => {
  it.each(["ar", "en"] as const)(
    "requires a layout only for ambiguous %s feature additions",
    (locale) => {
      const render = (layout?: string) =>
        renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <BlockPickerActions
              count={2}
              submitting={false}
              layout={layout}
              onLayoutChange={vi.fn()}
              onSubmit={vi.fn()}
            />
          </AdminI18nTestProvider>
        );
      const required = render("");
      expect(required).toContain(
        locale === "ar" ? "تصميم أقسام الميزة الجديدة" : "Layout for new feature sections"
      );
      expect(required).toMatch(/<button[^>]*disabled/);
      expect(required).toMatch(/<select[^>]*required/);
      expect(required).not.toContain('value="v3"');
      for (const layout of ["v1", "v2"]) {
        expect(required).toContain(`value="${layout}"`);
        expect(render(layout)).not.toMatch(/<button[^>]*disabled/);
      }
      expect(render()).not.toContain("<select");
      expect(render()).toContain("block-picker-dialog__add-selected");
    }
  );

  it("renders contained filters and results without a static footer", () => {
    const markup = renderToStaticMarkup(
      <BlockPickerDialog
        blocks={blocks}
        blockSource={{ block: vi.fn(), listBlocks: vi.fn() }}
        mode="multiple"
        onAdd={vi.fn()}
        onClose={vi.fn()}
        previewBaseUrl="https://public.taskedin.test"
      />
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-label="Blocks Library filters"');
    expect(markup).toContain('aria-label="Blocks Library results"');
    expect(markup).toContain('<article class="block-picker-card ');
    expect(markup).toContain('class="block-picker-card__select"');
    expect(markup).toContain("Show selected only");
    expect(markup).toContain("Showing 2 of 2 Blocks");
    expect(markup).toContain('href="/pages/blocks/block-1/preview"');
    expect(markup).toContain('aria-label="Preview Home Hero"');
    expect(markup).not.toContain("home.hero");
    expect(markup).not.toContain("<footer>");
  });

  it("keeps single selection limited to the latest Block", () => {
    const selected = toggleBlockSelection(new Set(["block-1"]), "block-2", "single");

    expect([...selected]).toEqual(["block-2"]);
    expect(toggleBlockSelection(selected, "block-2", "single").size).toBe(0);
  });

  it("toggles multiple selections independently", () => {
    const added = toggleBlockSelection(new Set(["block-1"]), "block-2", "multiple");
    const removed = toggleBlockSelection(added, "block-1", "multiple");

    expect([...added]).toEqual(["block-1", "block-2"]);
    expect([...removed]).toEqual(["block-2"]);
  });

  it("submits selected Blocks in catalogue order", () => {
    expect(orderedSelectedBlockIds(blocks, new Set(["block-2", "block-1"]))).toEqual([
      "block-1",
      "block-2"
    ]);
  });

  it("localizes the Blocks Library dialogue and presents Arabic identity first", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <BlockPickerDialog
          blocks={blocks}
          blockSource={{ block: vi.fn(), listBlocks: vi.fn() }}
          mode="multiple"
          onAdd={vi.fn()}
          onClose={vi.fn()}
          previewBaseUrl="https://public.taskedin.test"
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="فلاتر مكتبة الأقسام"');
    expect(markup).toContain('aria-label="نتائج مكتبة الأقسام"');
    expect(markup).toContain("عرض المحدد فقط");
    expect(markup.indexOf("واجهة")).toBeLessThan(markup.indexOf("Home Hero"));
    expect(markup).toContain("اختر قسمًا واحدًا أو أكثر لإضافتها وفق ترتيبها في المكتبة");
  });
});
