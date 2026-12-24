import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { TemplateSummary } from "../types";
import { TemplatePicker } from "./template-picker";
import { PageTemplateActions } from "./page-template-actions";

const template: TemplateSummary = {
  id: "template-1",
  key: "standard",
  nameAr: "قياسي",
  nameEn: "Standard",
  purpose: "STANDARD",
  isSystem: true,
  status: "ACTIVE",
  revision: 1,
  version: 1,
  sectionCount: 4,
  pageCount: 1,
  updatedAt: "2026-08-28T08:00:00.000Z"
};

const page = {
  purpose: "STANDARD",
  status: "PUBLISHED",
  sourceTemplateId: template.id,
  sourceTemplate: template,
  compositionMode: "CUSTOM"
} as const;
const templates = [
  template,
  {
    ...template,
    id: "other",
    nameEn: "Feature",
    nameAr: "خاصية",
    purpose: "FEATURE_DETAIL" as const
  },
  { ...template, id: "retired", nameEn: "Retired", status: "ARCHIVED" as const }
];

describe("PageTemplateActions", () => {
  it("shows the page source in Basic information, including archived lineage", () => {
    const markup = renderToStaticMarkup(
      <PageTemplateActions
        busy={false}
        canApply
        hasDrafts={false}
        onApply={vi.fn()}
        page={page}
        templates={[]}
      />
    );
    expect(markup).toContain("Source template");
    expect(markup).toContain("Custom — based on Standard");
    expect(markup).toContain('aria-haspopup="dialog"');
    expect(markup).not.toContain("Apply Template");
  });

  it("keeps the source visible without offering actions when permission is missing", () => {
    const markup = renderToStaticMarkup(
      <PageTemplateActions
        busy={false}
        canApply={false}
        hasDrafts={false}
        onApply={vi.fn()}
        page={page}
        templates={templates}
      />
    );
    expect(markup).toContain("Standard");
    expect(markup).toMatch(/<button[^>]*disabled/);
  });

  it("offers both actions for each active template, including other purposes", () => {
    const markup = renderToStaticMarkup(
      <TemplatePicker
        id="picker"
        busy={false}
        currentId={template.id}
        trigger={{ current: null }}
        hasDrafts={false}
        purpose={page.purpose}
        templates={templates}
        onClose={vi.fn()}
        onChoose={vi.fn()}
      />
    );
    expect(markup).toContain('aria-current="true"');
    expect(markup).toContain('aria-label="Append sections from Standard"');
    expect(markup).toContain('aria-label="Replace sections with Feature"');
    expect(markup.match(/<button/g)).toHaveLength(4);
    expect(markup).not.toContain("Retired");
  });

  it("explains disabled actions in Arabic until drafts are resolved", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <TemplatePicker
          id="picker"
          busy={false}
          currentId={template.id}
          trigger={{ current: null }}
          hasDrafts
          purpose={page.purpose}
          templates={templates}
          onClose={vi.fn()}
          onChoose={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("٤ أقسام");
    expect(markup).toContain("إضافة أقسام من قياسي");
    expect(markup).toContain("استبدال الأقسام بقالب خاصية");
    expect(markup.match(/احفظ التعديلات/gu)).toHaveLength(5);
    expect(markup.match(/tabindex="0"/gu)).toHaveLength(4);
    expect(markup.match(/<button[^>]*disabled/g)).toHaveLength(4);
  });
});
