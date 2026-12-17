import { expect, type Locator, type Page } from "@playwright/test";

import type { AdminLocale } from "../../../apps/admin-dashboard/src/i18n/admin-locale";
import {
  arMessages,
  enMessages,
  type AdminMessageKey
} from "../../../apps/admin-dashboard/src/i18n/messages/catalog";
import { adminBaseUrl } from "./admin-auth";

export const adminLocaleCookie = "taskedin_admin_locale";
export const adminLocales = ["en", "ar"] as const;
export const adminRouteWidths = [390, 1440] as const;
export const adminStructuralWidths = [390, 600, 768, 840, 1024, 1200, 1440, 1600, 1728] as const;

export type AdminLocalizationRoute = Readonly<{
  path: string;
  landmarkKey: AdminMessageKey;
  landmark?: "heading" | "label" | "text" | "button" | "link";
  landmarkScope?: "editor-header";
  compactLandmark?: Readonly<{ key: AdminMessageKey; role: "button" | "link" }>;
  timeout?: number;
}>;

export const adminAuthRoutes: readonly AdminLocalizationRoute[] = [
  { path: "/login", landmarkKey: "auth.login.title" },
  { path: "/forgot-password", landmarkKey: "auth.forgotPassword.title" },
  { path: "/reset-password?token=localization-e2e", landmarkKey: "auth.resetPassword.title" }
];

export const staticProtectedAdminRoutes: readonly AdminLocalizationRoute[] = [
  { path: "/dashboard", landmarkKey: "dashboard.welcome.eyebrow", landmark: "text" },
  { path: "/pages", landmarkKey: "pages.list.title" },
  { path: "/pages/new", landmarkKey: "pages.create.title" },
  { path: "/pages/templates", landmarkKey: "pageBuilder.templates.title" },
  {
    path: "/pages/templates/new",
    landmarkKey: "pageBuilder.templates.form.newMetadata",
    landmark: "text"
  },
  { path: "/popups", landmarkKey: "popups.list.title" },
  {
    path: "/popups/new",
    landmarkKey: "popups.editor.new",
    landmarkScope: "editor-header",
    compactLandmark: { key: "popups.editor.create", role: "button" }
  },
  { path: "/pages/blocks", landmarkKey: "pageBuilder.blocks.list.title" },
  { path: "/features", landmarkKey: "shell.navigation.allFeatures" },
  { path: "/features/new", landmarkKey: "shell.navigation.addFeaturePage" },
  {
    path: "/features/categories",
    landmarkKey: "content.collections.featureCategories.title"
  },
  { path: "/blogs", landmarkKey: "shell.navigation.allBlogs" },
  { path: "/blogs/new", landmarkKey: "shell.navigation.addBlogPost" },
  {
    path: "/blogs/categories",
    landmarkKey: "content.collections.blogCategories.title"
  },
  { path: "/blogs/tags", landmarkKey: "content.collections.blogTags.title" },
  { path: "/pricing/plans", landmarkKey: "pricing.plans.title" },
  { path: "/pricing/plans/new", landmarkKey: "pricing.plans.editor.create" },
  { path: "/pricing/modules", landmarkKey: "pricing.modules.title" },
  { path: "/pricing/modules/new", landmarkKey: "pricing.modules.editor.create" },
  { path: "/pricing/comparison-table", landmarkKey: "pricing.comparison.title" },
  { path: "/pricing/comparison-table/new", landmarkKey: "pricing.comparison.editor.create" },
  { path: "/pricing/quote-requests", landmarkKey: "quotes.title" },
  { path: "/forms/requests", landmarkKey: "forms.requests.title" },
  { path: "/forms/request-types", landmarkKey: "forms.requestTypes.title" },
  { path: "/forms/export", landmarkKey: "forms.export.title" },
  { path: "/odoo", landmarkKey: "odoo.dashboard.title" },
  { path: "/odoo/failed-queue", landmarkKey: "odoo.logs.failedTitle" },
  { path: "/odoo/field-mapping", landmarkKey: "odoo.mapping.title" },
  { path: "/odoo/settings", landmarkKey: "odoo.settings.title" },
  { path: "/media", landmarkKey: "media.page.title" },
  { path: "/media/new", landmarkKey: "media.upload.title" },
  { path: "/general/branding", landmarkKey: "shell.navigation.branding" },
  { path: "/general/site", landmarkKey: "shell.navigation.defaultLanguageRouting" },
  { path: "/general/external-links", landmarkKey: "settings.externalLinks.configured" },
  // Older bookmarks open the same General tabs.
  { path: "/settings/branding", landmarkKey: "shell.navigation.branding" },
  { path: "/settings/site", landmarkKey: "shell.navigation.defaultLanguageRouting" },
  { path: "/settings/external-links", landmarkKey: "settings.externalLinks.configured" },
  { path: "/site/navigation", landmarkKey: "shell.navigation.navigationMenus" },
  { path: "/site/navigation/arabic", landmarkKey: "shell.navigation.navigationMenus" },
  { path: "/site/navigation/english", landmarkKey: "shell.navigation.navigationMenus" },
  { path: "/site/footer", landmarkKey: "shell.navigation.footer" },
  { path: "/site/footer/sections", landmarkKey: "shell.navigation.footer" },
  { path: "/site/footer/platforms", landmarkKey: "shell.navigation.footer" },
  { path: "/site/footer/contact", landmarkKey: "shell.navigation.footer" },
  { path: "/administration/staff", landmarkKey: "administration.staff.title" },
  { path: "/administration/staff/new", landmarkKey: "administration.staff.title" },
  { path: "/administration/roles", landmarkKey: "administration.roles.title" },
  { path: "/administration/audit-trail", landmarkKey: "administration.audit.title" },
  { path: "/profile", landmarkKey: "profile.title" },
  { path: "/system/security", landmarkKey: "system.security.title" },
  { path: "/system/file-uploads", landmarkKey: "ops.uploads" },
  { path: "/system/email", landmarkKey: "system.access.email" },
  { path: "/localization-route-not-found", landmarkKey: "shell.notFound.title", landmark: "text" }
];

export const adminArchetypeRoutes = {
  dashboard: "/dashboard",
  longForm: "/settings/branding",
  media: "/media",
  popupEditor: "/popups/new",
  table: "/pages"
} as const;

export function adminLabel(key: AdminMessageKey, locale: AdminLocale): string {
  return (locale === "ar" ? arMessages : enMessages)[key];
}

export function oppositeAdminLocale(locale: AdminLocale): AdminLocale {
  return locale === "ar" ? "en" : "ar";
}

export async function setAdminLocale(page: Page, locale: AdminLocale): Promise<void> {
  await page.context().addCookies([
    {
      name: adminLocaleCookie,
      url: adminBaseUrl(),
      value: locale
    }
  ]);
}

export async function expectAdminDocument(page: Page, locale: AdminLocale): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
}

export async function expectNoDocumentOverflow(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) -
          document.documentElement.clientWidth
      )
    )
    .toBeLessThanOrEqual(1);
}

function routeLandmark(page: Page, route: AdminLocalizationRoute, label: string): Locator {
  const main = page.getByRole("main");
  const scope =
    route.landmarkScope === "editor-header" ? main.locator("[data-page-editor-header]") : main;
  if (route.landmark === "button" || route.landmark === "link") {
    return scope.getByRole(route.landmark, { name: label, exact: true }).first();
  }
  if (route.landmark === "text") {
    return scope.getByText(label, { exact: true }).first();
  }
  if (route.landmark === "label") {
    return scope.getByLabel(label, { exact: true }).first();
  }
  return scope.getByRole("heading", { name: label, exact: true }).first();
}

export async function expectLocalizedAdminRoute(
  page: Page,
  route: AdminLocalizationRoute,
  locale: AdminLocale
): Promise<void> {
  if (route.compactLandmark && (await page.evaluate(() => window.innerWidth)) < 600) {
    route = {
      ...route,
      landmarkKey: route.compactLandmark.key,
      landmark: route.compactLandmark.role
    };
  }
  const expected = adminLabel(route.landmarkKey, locale);
  const opposite = adminLabel(route.landmarkKey, oppositeAdminLocale(locale));
  await expectAdminDocument(page, locale);
  await expect(routeLandmark(page, route, expected)).toBeVisible({ timeout: route.timeout });
  if (opposite !== expected) {
    await expect(routeLandmark(page, route, opposite)).toHaveCount(0);
  }
  await expect(page.locator(".admin-language-switch")).toBeVisible();
  await expectNoDocumentOverflow(page);
}

export async function switchAdminLocaleWithKeyboard(
  page: Page,
  destination: AdminLocale
): Promise<void> {
  const trigger = page.locator(".admin-language-switch");
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await expectAdminDocument(page, destination);
  await expect(trigger).toBeFocused();
}

export async function firstRouteHref(
  page: Page,
  sourcePath: string,
  pattern: RegExp,
  timeout = 7_500
) {
  await page.goto(`${adminBaseUrl()}${sourcePath}`);
  await page
    .waitForFunction(
      ({ flags, source }) => {
        const matcher = new RegExp(source, flags);
        return Array.from(document.querySelectorAll<HTMLAnchorElement>("main a[href]")).some(
          (link) => matcher.test(link.getAttribute("href") ?? "")
        );
      },
      { flags: pattern.flags, source: pattern.source },
      { timeout }
    )
    .catch(() => undefined);
  const hrefs = await page.locator("main a[href]").evaluateAll((links) =>
    links.flatMap((link) => {
      const href = link.getAttribute("href");
      return href ? [href] : [];
    })
  );
  return hrefs.find((href) => pattern.test(href)) ?? null;
}

export async function firstRowActionHrefs(
  page: Page,
  sourcePath: string,
  patterns: readonly RegExp[]
): Promise<(string | null)[]> {
  await page.goto(`${adminBaseUrl()}${sourcePath}`);
  const row = page.getByRole("main").locator('tbody tr:has(button[aria-haspopup="menu"])').first();
  const trigger = row.locator('button[aria-haspopup="menu"]');
  await expect(trigger).toBeVisible({ timeout: 15_000 });
  await trigger.click();
  // Edit is an inline action. Preview is rendered in a menu outside the row.
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const hrefs = await row
    .locator("a[href]")
    .or(menu.locator("a[href]"))
    .evaluateAll((links) =>
      links.flatMap((link) => {
        const href = link.getAttribute("href");
        return href ? [href] : [];
      })
    );
  await page.keyboard.press("Escape");
  return patterns.map((pattern) => hrefs.find((href) => pattern.test(href)) ?? null);
}
