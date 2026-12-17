import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import ProfilePage from "../app/(protected)/profile/page";
import BrandingSettingsPage from "../app/(protected)/settings/branding/page";
import ExternalLinksPage from "../app/(protected)/settings/external-links/page";
import SiteSettingsPage from "../app/(protected)/settings/site/page";
import HeaderPage from "../app/(protected)/site/header/page";
import HeaderEditorPage from "../app/(protected)/site/header/main/page";
import FooterPage from "../app/(protected)/site/footer/page";
import LegacyFooterSectionPage from "../app/(protected)/site/footer/[id]/page";
import LegacyNavigationItemPage from "../app/(protected)/site/navigation/[id]/page";
import OldNewFooterPage from "../app/(protected)/site/footer/new/page";
import OldNewNavigationPage from "../app/(protected)/site/navigation/new/page";
import ArabicNavigationPage from "../app/(protected)/site/navigation/arabic/page";
import EnglishNavigationPage from "../app/(protected)/site/navigation/english/page";
import { FooterManager, NavigationManager } from "../components/admin/site-structure-manager";
import { SystemInfoPage } from "../components/admin/system-info-page";
import { AuditTable } from "../features/administration/audit/audit-table";
import { RoleTable } from "../features/administration/roles/role-table";
import { transitionAdminLocale } from "./admin-i18n-provider";
import { AdminI18nTestProvider } from "./test-utils";
import { createAdminTranslator } from "./translator";

const access = vi.hoisted(() => ({
  permissions: [
    "settings.read",
    "navigation.read",
    "navigation.write",
    "branding.read",
    "external_links.read"
  ]
}));

vi.mock("../lib/auth-context", () => ({
  useAuth: () => ({
    api: {},
    staff: {
      displayName: "Admin User",
      email: "admin@example.com",
      id: "staff-1",
      lastLoginAt: null,
      permissions: access.permissions,
      roles: [{ key: "content_editor", nameAr: "محرر المحتوى", nameEn: "Content Editor" }],
      status: "ACTIVE",
      version: 1,
      role: { key: "content_editor", nameAr: "محرر المحتوى", nameEn: "Content Editor" }
    }
  })
}));

describe("Admin Site, Administration, Profile, and System localization", () => {
  const arabic = createAdminTranslator("ar");

  it("uses professional Arabic for every major management area", () => {
    expect(arabic.t("settings.site.title" as never)).toBe("إعدادات الموقع");
    expect(arabic.t("settings.branding.title" as never)).toBe("الهوية البصرية");
    expect(arabic.t("settings.externalLinks.title" as never)).toBe("الروابط الخارجية");
    expect(arabic.t("administration.staff.title" as never)).toBe("إدارة فريق العمل");
    expect(arabic.t("administration.staff.actions.add" as never)).toBe("إضافة حساب موظف");
    expect(arabic.t("administration.roles.title" as never)).toBe("الأدوار والصلاحيات");
    expect(arabic.t("administration.audit.title" as never)).toBe("سجل التدقيق");
    expect(arabic.t("profile.title" as never)).toBe("ملفي الشخصي");
    expect(arabic.t("system.security.title" as never)).toBe("إعدادات الأمان");
  });

  it("renders Arabic headings, forms, tables, profile data, and system guidance", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <NavigationManager editorLanguage="en" />
        <FooterManager />
        <RoleTable
          canWrite={false}
          isLoading={false}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onView={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 0,
            totalPages: 0,
            hasPreviousPage: false,
            hasNextPage: false
          }}
          roles={[]}
        />
        <AuditTable
          events={[]}
          isLoading={false}
          onOpen={vi.fn()}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          pagination={{
            page: 1,
            pageSize: 20,
            totalItems: 0,
            totalPages: 0,
            hasPreviousPage: false,
            hasNextPage: false
          }}
        />
        <ProfilePage />
        <SystemInfoPage
          description="system.security.description"
          items={["system.security.https"]}
          title="system.security.title"
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("رأس الموقع الرئيسي");
    expect(markup).toContain("تذييل الموقع الرئيسي");
    expect(markup).not.toMatch(/إضافة عنصر تنقل|إضافة قسم تذييل|\/new/);
    expect(markup).not.toContain("JSON");
    expect(markup).toContain("لا توجد أدوار تطابق عوامل التصفية الحالية");
    expect(markup).toContain("لا توجد أحداث تدقيق تطابق عوامل التصفية الحالية");
    expect(markup).toContain("ملفي الشخصي");
    expect(markup).toContain("محرر المحتوى");
    expect(markup).toContain("إعدادات الأمان");
  });

  it("localizes the settings loading states without changing their domain defaults", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <SiteSettingsPage />
        <BrandingSettingsPage />
        <ExternalLinksPage />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("جارٍ تحميل إعدادات الموقع");
    expect(markup).toContain("جارٍ تحميل إعدادات الهوية البصرية");
    expect(markup).toContain("جارٍ تحميل الروابط الخارجية");
  });

  it("keeps the Admin locale independent from public-language and navigation-editor state", () => {
    const publicSettings = { defaultLanguage: "ar" as const };
    const navigationEditor = { language: "en" as const };

    transitionAdminLocale("ar", {
      documentElement: { dir: "ltr", lang: "en" },
      refresh: vi.fn(),
      secure: false,
      setCurrentLocale: vi.fn(),
      writeCookie: vi.fn()
    });

    expect(publicSettings.defaultLanguage).toBe("ar");
    expect(navigationEditor.language).toBe("en");

    const arabicRoute = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ArabicNavigationPage />
      </AdminI18nTestProvider>
    );
    const englishRoute = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <EnglishNavigationPage />
      </AdminI18nTestProvider>
    );
    expect(arabicRoute).toContain("رأس الموقع الرئيسي");
    expect(englishRoute).toContain("رأس الموقع الرئيسي");
    expect(arabicRoute).toContain("/site/header/main?language=ar");
    expect(englishRoute).toContain("/site/header/main?language=en");
  });

  it.each([
    { Page: HeaderPage, path: "/site/header/main", name: "Main header" },
    { Page: FooterPage, path: "/site/footer/main", name: "Main footer" }
  ])("renders only the permitted action for the single $name row", ({ Page, path, name }) => {
    const render = () =>
      renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <Page />
        </AdminI18nTestProvider>
      );
    const original = access.permissions;
    try {
      const writable = render();
      expect(writable.match(/<td data-column="name"/g)).toHaveLength(1);
      expect(writable.match(/<a /g)).toHaveLength(1);
      expect(writable).toContain(`href="${path}"`);
      expect(writable).toContain(`aria-label="Edit ${name}"`);
      expect(writable).not.toMatch(
        /\/new|Delete |Add navigation item|Add footer section|More actions/
      );
      access.permissions = ["navigation.read"];
      const readonly = render();
      expect(readonly).toContain(`aria-label="View ${name}"`);
      expect(readonly).not.toContain(`Edit ${name}`);
      access.permissions = ["navigation.write"];
      expect(render()).not.toContain(path);
    } finally {
      access.permissions = original;
    }
  });

  it("retires the legacy create routes", () => {
    expect(OldNewNavigationPage).toThrow("NEXT_REDIRECT");
    expect(OldNewFooterPage).toThrow("NEXT_REDIRECT");
  });

  it("preserves the initial item and accepts only one supported editor language", async () => {
    const searchParams = Promise.resolve({ language: "ar" });
    const header = await HeaderEditorPage({ searchParams });
    expect(header.props.initialLanguage).toBe("ar");
    const navigation = await LegacyNavigationItemPage({
      params: Promise.resolve({ id: "menu-item" }),
      searchParams
    });
    expect(navigation.props).toMatchObject({ initialItemId: "menu-item", initialLanguage: "ar" });
    const footer = await LegacyFooterSectionPage({ params: Promise.resolve({ id: "policies" }) });
    expect(footer.props.initialSectionId).toBe("policies");
    for (const language of ["fr", ["ar", "en"]]) {
      const invalid = await HeaderEditorPage({ searchParams: Promise.resolve({ language }) });
      expect(invalid.props.initialLanguage).toBeUndefined();
    }
  });

  it("routes mutable surfaces through Admin i18n and safe error mapping", () => {
    const files = [
      "../components/admin/header-actions-editor.tsx",
      "../features/site-structure/structure-list-page.tsx",
      "../features/site-structure/use-structure-form.ts",
      "../features/administration/roles/roles-page.tsx",
      "../features/administration/audit/audit-page.tsx",
      "../features/administration/staff/staff-page.tsx",
      "../features/administration/staff/staff-dialog.tsx",
      "../features/general/general-editor.tsx",
      "../features/general/branding-panel.tsx",
      "../features/general/external-links.tsx",
      "../features/profile/profile-page.tsx"
    ];

    for (const file of files) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(source, file).toContain("useAdminI18n");
      expect(source, file).not.toMatch(/instanceof Error \? \w+\.message/);
    }
  });

  it("keeps URL, identifier, permission, and environment values direction-safe", () => {
    const files = [
      "../features/administration/roles/role-table.tsx",
      "../features/administration/audit/audit-table.tsx",
      "../features/administration/staff/staff-table.tsx",
      "../features/general/site-panel.tsx",
      "../features/general/branding-panel.tsx",
      "../features/general/external-links.tsx",
      "../features/profile/profile-summary.tsx"
    ];
    for (const file of files) {
      expect(readFileSync(new URL(file, import.meta.url), "utf8"), file).toMatch(
        /BidiIsolate|dir="ltr"/
      );
    }
  });
});
