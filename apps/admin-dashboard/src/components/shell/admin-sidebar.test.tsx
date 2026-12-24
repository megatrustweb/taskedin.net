import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedStaff } from "../../lib/types";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { AdminSidebar, type AdminSidebarProps } from "./admin-sidebar";

const staff: AuthenticatedStaff = {
  id: "staff-1",
  email: "admin@example.test",
  displayName: "Admin User",
  status: "ACTIVE",
  role: { key: "super_admin", nameEn: "Super Admin" },
  roles: [{ key: "super_admin", nameEn: "Super Admin" }],
  permissions: [
    "pages.read",
    "pages.write",
    "features.read",
    "features.write",
    "blog.read",
    "blog.write",
    "pricing.read",
    "branding.read",
    "settings.read"
  ],
  version: 1
};

const baseProps: AdminSidebarProps = {
  staff,
  brandName: "Taskedin",
  logoUrl: null,
  activeEntryHref: "/pages",
  activeGroupKey: "pages",
  openGroupKey: "pages",
  flyoutGroupKey: null,
  isCollapsed: false,
  isMobileOpen: false,
  onToggleCollapsed: vi.fn(),
  onToggleGroup: vi.fn(),
  onCloseMobile: vi.fn(),
  onDismissLayers: vi.fn()
};

function renderSidebar(locale: "en" | "ar", props = baseProps) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      {createElement(AdminSidebar, props)}
    </AdminI18nTestProvider>
  );
}

describe("AdminSidebar", () => {
  it("marks the active group and page accessibly", () => {
    const markup = renderSidebar("en");
    expect(markup).toContain('aria-expanded="true"');
    expect(markup).toContain('aria-current="page"');
    expect(markup).toContain("All Pages");
  });

  it.each(["en", "ar"] as const)("omits restricted links and empty groups for %s", (locale) => {
    const limited = { ...baseProps, staff: { ...staff, permissions: ["pages.read"] } };
    const markup = renderSidebar(locale, limited);
    expect(markup).toContain('href="/pages"');
    expect(markup).toContain('href="/profile"');
    expect(markup).not.toContain('href="/pages/new"');
    expect(markup).not.toContain('href="/administration/staff"');
    expect(markup).not.toContain("sidebar-group-trigger-system");
    expect(markup).not.toContain("Not permitted");
    const flyout = renderSidebar(locale, {
      ...limited,
      isCollapsed: true,
      flyoutGroupKey: "pages"
    });
    expect(flyout).toContain('href="/pages"');
    expect(flyout).not.toContain('href="/pages/new"');
  });

  it("renders a labelled rail flyout without expanding the shell", () => {
    const markup = renderSidebar("en", {
      ...baseProps,
      isCollapsed: true,
      flyoutGroupKey: "pricing"
    });
    expect(markup).toContain('data-sidebar-mode="collapsed"');
    expect(markup).toContain('aria-label="Pricing navigation"');
    expect(markup).toContain("Plan Modules");
    expect(markup).not.toContain("Comparison Table");
  });

  it("groups general settings without deferred tabs in the sidebar", () => {
    const markup = renderSidebar("en", {
      ...baseProps,
      activeEntryHref: "/general",
      activeGroupKey: "site-settings",
      openGroupKey: "site-settings"
    });
    expect(markup).toContain('href="/general"');
    expect(markup).toContain("General");
    expect(markup).not.toContain("SEO Settings");
    expect(markup).not.toContain('title="Deferred to Phase 3B"');
  });

  it("auto-expands the active top-level Blogs group", () => {
    const markup = renderSidebar("en", {
      ...baseProps,
      activeEntryHref: "/blogs/tags",
      activeGroupKey: "blogs",
      openGroupKey: "blogs"
    });

    expect(markup).toContain('href="/blogs"');
    expect(markup).toContain("All Blogs");
    expect(markup).toContain('href="/blogs/tags"');
    expect(markup).toContain('aria-current="page"');
  });

  it("uses separate expanded and collapsed logo assets without rendering a profile section", () => {
    const legacyStaff = {
      ...staff,
      displayName: undefined
    } as unknown as AuthenticatedStaff;
    const markup = renderSidebar("en", { ...baseProps, staff: legacyStaff });

    expect(markup).toContain("/brand/taskedin-logo-land.png");
    expect(markup).toContain("/brand/taskedin-favicon.png");
    expect(markup).not.toContain("sidebar-profile-link");
  });

  it("renders Arabic navigation and accessible controls", () => {
    const markup = renderSidebar("ar", {
      ...baseProps,
      isCollapsed: true,
      flyoutGroupKey: "pricing"
    });

    expect(markup).toContain('aria-label="تنقل لوحة التحكم"');
    expect(markup).toContain('aria-label="تنقل الأسعار"');
    expect(markup).toContain("وحدات الخطط");
    expect(markup).not.toContain("جدول المقارنة");
    expect(markup).toContain('aria-label="توسيع الشريط الجانبي"');
  });
});
