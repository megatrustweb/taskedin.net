import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../components/media/media-picker", () => ({
  MediaPicker: ({ controls }: { controls: ReactNode }) => (
    <div data-media-control="">{controls}</div>
  )
}));

import { AdminColorSchemeProvider } from "../../components/shell/admin-color-scheme-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));
vi.mock("../../components/snackbar-provider", () => ({
  useSnackbar: () => ({ notify: vi.fn() })
}));
vi.mock("../../lib/auth-context", () => ({
  useAuth: () => ({
    api: {},
    staff: { permissions: ["popups.write", "popups.publish", "popup_leads.read"] }
  })
}));
import { PopupEditorPage } from "./popup-editor-page";
import { PopupDeleteDialog } from "./popup-delete-dialog";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

describe("PopupEditorPage orchestration", () => {
  it.each(["en", "ar"] as const)("renders the shared delete confirmation in %s", (locale) => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <PopupDeleteDialog
          popup={{ nameAr: "عرض خاص", nameEn: "Special offer" }}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain(locale === "en" ? "Special offer" : "عرض خاص");
    expect(html).toContain(locale === "en" ? "Delete" : "حذف");
  });

  it("retains dirty state through conflicts and exposes every managed lifecycle", () => {
    const source = readFileSync(new URL("./popup-editor-page.tsx", import.meta.url), "utf8");
    const failureSource = readFileSync(
      new URL("./use-popup-editor-failure.ts", import.meta.url),
      "utf8"
    );
    expect(source).toContain("useEditorNavigationGuard");
    expect(source).toContain("<UnsavedChangesDialog");
    expect(source).toContain("EditorTargetProvider");
    expect(source).toContain("usePopupStaticTargets");
    expect(source).not.toContain("useUnsavedPopupGuard");
    expect(source).toContain("usePopupEditorFailure");
    expect(source).toContain("api.popups.activate");
    expect(source).toContain("api.popups.deactivate");
    expect(source).toContain("api.popups.archive");
    expect(source).toContain("api.popups.resetDismissal");
    expect(source).toContain("api.popups.remove");
    expect(source).toContain("api.popups.duplicate");
    expect(source).toContain("if (!popup || isDirty) return");
    expect(source).toContain("popupFormToWriteInput(form, defaultKind ?? popup?.kind)");
    expect(failureSource).toContain("readPopupTargetConflicts(reason)");
    expect(source).toContain("popup-editor-form");
    expect(source).toContain("navigateToIssue");
    expect(source).toContain("requestIssue");
    expect(source).toContain("if (popupId && !popup)");
    expect(source).toMatch(/const result = popupId\s+\? await api\.popups\.update/);
    expect(source).toContain("localizeAdminError");
    expect(source).toContain("<PopupDeleteDialog");
    expect(source).not.toContain("window.confirm(");
    expect(source).not.toContain("reason.message");
    expect(source).not.toContain("useSearchParams");
    expect(source).not.toContain("?duplicate=");
    expect(source).not.toContain("publicRequestTypes");
    expect(source).not.toContain("requestTypes");
    expect(source.match(/permitNextNavigation\(\)/g)?.length).toBeGreaterThanOrEqual(4);
    expect(source.match(/requestNavigation\(/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it("renders one Page-style form with Global settings before the visual editor", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="system">
        <PopupEditorPage />
      </AdminColorSchemeProvider>
    );

    expect(markup.match(/<form/g)?.length).toBe(1);
    expect(markup).toMatch(/<form[^>]*id="popup-editor-form"/);
    expect(markup.indexOf("Global settings")).toBeLessThan(markup.indexOf("Popup visual editor"));
    expect(markup).toContain("page-visual-editor");
    expect(markup).toContain('aria-label="Popup settings inspector"');
    expect(markup).toContain('aria-label="Mobile preview"');
    expect(markup).toContain('aria-label="Wide preview"');
    expect(markup).toContain("Create popup");
    expect(markup).not.toContain("Server readiness issues");
  });

  it("uses one shared Popup dirty source and retains drafts when save fails", () => {
    const source = readFileSync(new URL("./popup-editor-page.tsx", import.meta.url), "utf8");

    expect(source).toContain('id: "popup"');
    expect(source).toContain('t("popups.unsaved.dirtySource")');
    expect(source).toContain('consumeError(reason, popupId || defaultKind ? "save" : "create")');
    expect(source).not.toMatch(/catch \(reason\)[\s\S]{0,180}setForm/);
  });
});
