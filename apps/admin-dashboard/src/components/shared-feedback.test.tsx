import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../i18n/test-utils";
import { ConfirmationDialog } from "./confirmation-dialog";
import { SnackbarItem } from "./snackbar-provider";

describe("shared feedback localization", () => {
  it("localizes confirmation defaults in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ConfirmationDialog
          confirmLabel="حذف"
          description="لا يمكن التراجع عن هذا الإجراء."
          isBusy
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
          title="حذف السجل؟"
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="إغلاق مربع الحوار"');
    expect(markup).toContain(">إلغاء<");
    expect(markup).toContain("جارٍ التنفيذ…");
  });

  it("keeps dismissal available while disabling an unavailable confirmation", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ConfirmationDialog
          confirmDisabled
          confirmLabel="Delete"
          description="Choose a replacement first."
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
          title="Delete role?"
        />
      </AdminI18nTestProvider>
    );

    expect(markup).not.toMatch(/aria-label="Close dialog"[^>]*disabled/u);
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>Delete<\/button>/u);
  });

  it("localizes notification dismissal in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <SnackbarItem
          item={{ id: 1, title: "تم الحفظ", tone: "success", duration: 5000 }}
          onRemove={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="إغلاق الإشعار"');
    expect(markup).toContain("تم الحفظ");
  });
});
