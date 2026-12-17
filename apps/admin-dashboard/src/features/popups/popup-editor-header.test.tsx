import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { createAdminTranslator } from "../../i18n/translator";
import { PopupEditorHeader, popupActionItems } from "./popup-editor-header";
import type { PopupCampaignDetail } from "./types";

const popup = {
  id: "popup-1",
  nameAr: "حملة",
  nameEn: "Campaign",
  status: "DRAFT",
  version: 3,
  activatedAt: null
} as PopupCampaignDetail;

describe("PopupEditorHeader", () => {
  it("disables persisted-state actions while the editor has unsaved changes", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PopupEditorHeader
          canPublish
          canReadForms
          canWrite
          formName="Campaign"
          isDirty
          isWorking={false}
          onAction={vi.fn()}
          onDuplicate={vi.fn()}
          onPreview={vi.fn()}
          popup={popup}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('class="page-editor-header"');
    expect(markup).toContain('href="/popups"');
    expect(markup).toContain('form="popup-editor-form"');
    expect(markup).toContain('aria-label="Save popup"');
    expect(markup).toContain("Unsaved");
    expect(markup).toContain('aria-label="Popup actions"');
    expect(
      popupActionItems({
        canPublish: true,
        canWrite: true,
        isDirty: true,
        isWorking: false,
        onAction: vi.fn(),
        onDuplicate: vi.fn(),
        popup
      }).every((action) => action.disabled)
    ).toBe(true);
  });

  it("wraps a long title and permits delete only for archived or never-activated drafts", () => {
    const archived = renderToStaticMarkup(
      <PopupEditorHeader
        canPublish
        canReadForms
        canWrite
        formName={"X".repeat(160)}
        isDirty={false}
        isWorking={false}
        onAction={vi.fn()}
        onDuplicate={vi.fn()}
        onPreview={vi.fn()}
        popup={{ ...popup, nameEn: "X".repeat(160), status: "ARCHIVED" }}
      />
    );
    expect(archived).toContain("popup-editor-title");
    expect(archived).toContain('aria-label="Popup actions"');
    expect(
      popupActionItems({
        canPublish: true,
        canWrite: true,
        isDirty: false,
        isWorking: false,
        onAction: vi.fn(),
        onDuplicate: vi.fn(),
        popup: { ...popup, status: "ARCHIVED" }
      }).map((action) => action.label)
    ).toContain("Delete");

    const active = renderToStaticMarkup(
      <PopupEditorHeader
        canPublish
        canReadForms
        canWrite
        formName="Campaign"
        isDirty={false}
        isWorking={false}
        onAction={vi.fn()}
        onDuplicate={vi.fn()}
        onPreview={vi.fn()}
        popup={{ ...popup, status: "ACTIVE", activatedAt: "2026-09-20T00:00:00.000Z" }}
      />
    );
    expect(active).toContain("Active");
    expect(
      popupActionItems({
        canPublish: true,
        canWrite: true,
        isDirty: false,
        isWorking: false,
        onAction: vi.fn(),
        onDuplicate: vi.fn(),
        popup: { ...popup, status: "ACTIVE", activatedAt: "2026-09-20T00:00:00.000Z" }
      }).map((action) => action.label)
    ).not.toContain("Delete");
  });

  it("shows lead management only for a saved Contact campaign with popup_leads.read", () => {
    const contact = renderToStaticMarkup(
      <PopupEditorHeader
        canPublish
        canReadForms
        canWrite
        formName="Contact campaign"
        isDirty={false}
        isWorking={false}
        onAction={vi.fn()}
        onDuplicate={vi.fn()}
        onPreview={vi.fn()}
        popup={{ ...popup, kind: "CONTACT_FORM" } as PopupCampaignDetail}
      />
    );
    expect(contact).toContain('href="/popups/leads?popupCampaignId=popup-1"');
    expect(contact).toContain("View leads");

    const create = renderToStaticMarkup(
      <PopupEditorHeader
        canPublish
        canReadForms
        canWrite
        formName=""
        isDirty={false}
        isWorking={false}
        onAction={vi.fn()}
        onDuplicate={vi.fn()}
        onPreview={vi.fn()}
        popup={null}
      />
    );
    expect(create).toContain("New popup");
    expect(create).toContain('aria-label="Create popup"');
    expect(create).not.toContain("View leads");
    expect(create).not.toContain("Preview");
  });

  it("uses the Arabic campaign name and localized lifecycle controls", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupEditorHeader
          canPublish
          canReadForms
          canWrite
          formName="حملة"
          isDirty
          isWorking={false}
          onAction={vi.fn()}
          onDuplicate={vi.fn()}
          onPreview={vi.fn()}
          popup={popup}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="العودة إلى النوافذ المنبثقة"');
    expect(markup).toContain(">حملة<");
    expect(markup).toContain(">مسودة<");
    expect(markup).toContain("تغييرات غير محفوظة");
    expect(markup).toContain("معاينة");
    expect(
      popupActionItems({
        canPublish: true,
        canWrite: true,
        isDirty: false,
        isWorking: false,
        onAction: vi.fn(),
        onDuplicate: vi.fn(),
        popup,
        translator: createAdminTranslator("ar")
      }).map((action) => action.label)
    ).toEqual(["إنشاء نسخة", "تفعيل", "إعادة ضبط عدم الإظهار", "أرشفة", "حذف"]);
  });
});
