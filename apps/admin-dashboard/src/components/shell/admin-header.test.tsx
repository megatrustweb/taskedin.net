import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { AuthenticatedStaff } from "../../lib/types";
import { AdminColorSchemeProvider } from "./admin-color-scheme-provider";
import { AdminHeader } from "./admin-header";

const staff: AuthenticatedStaff = {
  id: "staff-1",
  email: "admin@example.test",
  displayName: "Ahmed Admin",
  status: "ACTIVE",
  role: { key: "super_admin", nameEn: "Super Admin", nameAr: "مدير النظام" },
  roles: [{ key: "super_admin", nameEn: "Super Admin", nameAr: "مدير النظام" }],
  permissions: [],
  version: 1
};

function renderHeader(locale: "en" | "ar", isStaffMenuOpen = false) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <AdminColorSchemeProvider initialPreference="system">
        <AdminHeader
          isStaffMenuOpen={isStaffMenuOpen}
          onOpenMobile={vi.fn()}
          onSignOut={vi.fn()}
          onToggleStaffMenu={vi.fn()}
          siteUrl={null}
          staff={staff}
        />
      </AdminColorSchemeProvider>
    </AdminI18nTestProvider>
  );
}

function renderWithProviders(locale: "en" | "ar", header: React.ReactNode) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <AdminColorSchemeProvider initialPreference="system">{header}</AdminColorSchemeProvider>
    </AdminI18nTestProvider>
  );
}

describe("AdminHeader", () => {
  it("renders the safe site action and an accessible staff trigger", () => {
    const markup = renderWithProviders(
      "en",
      <AdminHeader
        isStaffMenuOpen={false}
        onOpenMobile={vi.fn()}
        onSignOut={vi.fn()}
        onToggleStaffMenu={vi.fn()}
        siteUrl="https://taskedin.test/"
        staff={staff}
      />
    );
    expect(markup).not.toContain('aria-label="Breadcrumb"');
    expect(markup).toContain("Visit site");
    expect(markup).toContain("Open public website");
    expect(markup).toContain('aria-label="Open staff menu"');
    expect(markup).toContain("Super Admin");

    const leadingStart = markup.indexOf('class="admin-header-leading"');
    const siteAction = markup.indexOf('class="admin-view-site-link"');
    const actionsStart = markup.indexOf('class="admin-header-actions"');
    expect(leadingStart).toBeGreaterThanOrEqual(0);
    expect(siteAction).toBeGreaterThan(leadingStart);
    expect(siteAction).toBeLessThan(actionsStart);
  });

  it("omits the site action and exposes profile/sign-out only when the menu is open", () => {
    const closed = renderWithProviders(
      "en",
      <AdminHeader
        isStaffMenuOpen={false}
        onOpenMobile={vi.fn()}
        onSignOut={vi.fn()}
        onToggleStaffMenu={vi.fn()}
        siteUrl={null}
        staff={staff}
      />
    );
    const open = renderWithProviders(
      "en",
      <AdminHeader
        isStaffMenuOpen
        onOpenMobile={vi.fn()}
        onSignOut={vi.fn()}
        onToggleStaffMenu={vi.fn()}
        siteUrl={null}
        staff={staff}
      />
    );
    expect(closed).not.toContain("Visit site");
    expect(closed).not.toContain("Sign out");
    expect(open).toContain('href="/profile"');
    expect(open).toContain("Sign out");
  });

  it("renders a safe identity when an older session omits displayName", () => {
    const legacyStaff = {
      ...staff,
      displayName: undefined
    } as unknown as AuthenticatedStaff;
    const markup = renderWithProviders(
      "en",
      <AdminHeader
        isStaffMenuOpen={false}
        onOpenMobile={vi.fn()}
        onSignOut={vi.fn()}
        onToggleStaffMenu={vi.fn()}
        siteUrl={null}
        staff={legacyStaff}
      />
    );

    expect(markup).toContain("Admin");
    expect(markup).toContain('admin-staff-avatar">A</span>');
  });

  it("places Language, Appearance, and Staff controls in logical order", () => {
    const markup = renderHeader("en");
    const languageSwitch = markup.indexOf('class="admin-language-switch"');
    const colorScheme = markup.indexOf('data-admin-color-scheme-trigger=""');
    const staffMenu = markup.indexOf('class="admin-staff-menu-wrap"');

    expect(languageSwitch).toBeGreaterThanOrEqual(0);
    expect(colorScheme).toBeGreaterThan(languageSwitch);
    expect(colorScheme).toBeLessThan(staffMenu);
    expect(markup).toContain('aria-label="Switch Admin language to Arabic"');
    expect(markup).toContain("Current appearance: System. Choose display mode");
    expect(markup).toContain(">AR<");
  });

  it("renders the destination-language control in Arabic", () => {
    const markup = renderHeader("ar");
    expect(markup).toContain('aria-label="تغيير لغة لوحة التحكم إلى الإنجليزية"');
    expect(markup).toContain(">EN<");
    expect(markup).toContain("مدير النظام");
    expect(markup).toContain('aria-label="فتح قائمة الحساب"');
    expect(markup).toContain("المظهر الحالي: إعداد النظام. اختر وضع العرض");
  });

  it("keeps the email address isolated as left-to-right content", () => {
    const markup = renderHeader("ar", true);
    expect(markup).toContain('<span dir="ltr">admin@example.test</span>');
    expect(markup).toContain("ملفي الشخصي");
    expect(markup).toContain("تسجيل الخروج");
  });
});
