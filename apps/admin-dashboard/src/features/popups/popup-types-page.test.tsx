import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { PopupTypesTable } from "./popup-types-page";
import { PopupOverlapNotice } from "./popup-overlap-notice";
import { PopupEditorHeader } from "./popup-editor-header";
import type { PopupTypeDefaults } from "./types";
const items: PopupTypeDefaults[] = [
  { kind: "OFFER", version: 0, defaults: null },
  { kind: "CONTACT_FORM", version: 0, defaults: null }
];

describe("fixed popup types", () => {
  it.each(["ar", "en"] as const)(
    "only exposes default editing to authorized staff in %s",
    (locale) => {
      const table = (canWrite: boolean) =>
        renderToStaticMarkup(
          <AdminI18nTestProvider locale={locale}>
            <PopupTypesTable items={items} canWrite={canWrite} />
          </AdminI18nTestProvider>
        );
      const reader = table(false);
      expect(reader).not.toContain("/popups/types/");
      expect(reader).toContain(locale === "ar" ? "نموذج تواصل" : "Contact form");
      const writer = table(true);
      expect(writer).toContain("/popups/types/OFFER");
      expect(writer).toContain("/popups/types/CONTACT_FORM");
      expect(writer).not.toContain("/popups/new");
      expect(writer).not.toContain("Delete");
    }
  );

  it("has its own save label with no campaign lifecycle actions", () => {
    const markup = renderToStaticMarkup(
      <PopupEditorHeader
        defaultsMode
        canPublish
        canReadForms
        canWrite
        formName=""
        isDirty
        isWorking={false}
        onAction={vi.fn()}
        onDuplicate={vi.fn()}
        onPreview={vi.fn()}
        popup={null}
      />
    );
    expect(markup).toContain('href="/popups/types"');
    expect(markup).toContain("Save defaults");
    expect(markup).not.toContain("Create popup");
    expect(markup).not.toContain("Popup actions");
  });

  it.each(["ar", "en"] as const)(
    "announces overlap without blocking the editor in %s",
    (locale) => {
      const warning = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <PopupOverlapNotice
            conflicts={[
              {
                campaignId: "test-id",
                nameAr: "التواصل",
                nameEn: "Contact",
                overlappingPageIds: ["home"]
              }
            ]}
          />
        </AdminI18nTestProvider>
      );
      expect(warning).toContain('role="status"');
      expect(warning).toContain('href="/popups/test-id"');
      expect(warning).toContain(locale === "ar" ? "يمكنك المتابعة" : "You can continue");
      expect(warning).not.toContain('role="alert"');
    }
  );
});
