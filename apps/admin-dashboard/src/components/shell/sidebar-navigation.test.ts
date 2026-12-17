import { describe, expect, it } from "vitest";
import { sidebarGroups } from "../sidebar-config";
import { createAdminTranslator } from "../../i18n/translator";
import { buildAdminBreadcrumbs, resolveSidebarLocation } from "./sidebar-navigation";

function location(value: string) {
  const url = new URL(value, "https://admin.taskedin.test");
  return resolveSidebarLocation(url.pathname, url.searchParams);
}

const en = createAdminTranslator("en").t;
const ar = createAdminTranslator("ar").t;

describe("sidebar navigation", () => {
  it("keeps legacy navigation links under the single Header entry", () => {
    const header = location("/site/header");
    expect(header).toMatchObject({
      activeEntry: { href: "/site/header", permissions: ["navigation.read"] },
      activeGroup: { key: "site-settings" }
    });
    for (const path of [
      "/site/header/main",
      "/site/navigation",
      "/site/navigation/arabic",
      "/site/navigation/english",
      "/site/navigation/item-id?language=ar"
    ]) {
      expect(location(path)).toEqual(header);
    }
    expect(location("/site/navigation-old").activeEntry).toBeNull();
    expect(location("/site/footer/main").activeEntry?.href).toBe("/site/footer");
    expect(buildAdminBreadcrumbs(header, ar).at(-1)).toEqual({
      label: "رأس الموقع",
      href: "/site/header"
    });
  });

  it("resolves the direct dashboard entry", () => {
    expect(location("/dashboard")).toMatchObject({
      activeEntry: { href: "/dashboard", labelKey: "shell.navigation.dashboard" },
      activeGroup: null
    });
  });

  it("prefers the most specific nested route", () => {
    expect(location("/pages/new")).toMatchObject({
      activeEntry: { href: "/pages/new", labelKey: "shell.navigation.addNewPage" },
      activeGroup: { key: "pages", labelKey: "shell.navigation.pages" }
    });
    expect(location("/pages/page-123")).toMatchObject({
      activeEntry: { href: "/pages", labelKey: "shell.navigation.allPages" },
      activeGroup: { key: "pages", labelKey: "shell.navigation.pages" }
    });
  });

  it("keeps templates and the Blocks Library in Pages without a Page Builder group", () => {
    const pages = sidebarGroups.find((group) => group.key === "pages");

    expect(pages?.items.map((item) => item.href)).toEqual([
      "/pages",
      "/pages/new",
      "/pages/templates",
      "/pages/blocks"
    ]);
    expect(sidebarGroups.some((group) => group.key === "page-builder")).toBe(false);
    expect(location("/pages/templates")).toMatchObject({
      activeEntry: { href: "/pages/templates", labelKey: "shell.navigation.templates" },
      activeGroup: { key: "pages" }
    });
    expect(location("/pages/blocks")).toMatchObject({
      activeEntry: { href: "/pages/blocks", labelKey: "shell.navigation.blocksLibrary" },
      activeGroup: { key: "pages" }
    });
  });
  it("resolves popup editor, preview, and type defaults", () => {
    expect(buildAdminBreadcrumbs(location("/popups"), en)).toEqual([
      { label: "Admin", href: "/dashboard" },
      { label: "Popups" },
      { label: "All Popups", href: "/popups" }
    ]);
    expect(location("/popups/new").activeEntry?.href).toBe("/popups/new");
    expect(location("/popups/types/CONTACT_FORM").activeEntry?.href).toBe("/popups/types");
    expect(location("/popups/popup-123/preview")).toMatchObject({
      activeEntry: { href: "/popups", labelKey: "shell.navigation.allPopups" },
      activeGroup: { key: "popups" }
    });
  });

  it("keeps Media Library focused on the library and upload workflow", () => {
    const media = sidebarGroups.find((group) => group.key === "media-library");
    expect(media?.items.map((item) => item.labelKey)).toEqual([
      "shell.navigation.allMedia",
      "shell.navigation.addNewMedia"
    ]);
    expect(location("/media").activeEntry).toMatchObject({ labelKey: "shell.navigation.allMedia" });
    expect(location("/media/new").activeEntry).toMatchObject({
      labelKey: "shell.navigation.addNewMedia"
    });
  });

  it("keeps dynamic editors inside the nearest stable group", () => {
    expect(location("/blogs/post-123")).toMatchObject({
      activeEntry: { href: "/blogs", labelKey: "shell.navigation.allBlogs" },
      activeGroup: { key: "blogs" }
    });
  });

  it("keeps popup lead list and detail routes active in Popups", () => {
    expect(location("/popups/leads")).toMatchObject({
      activeEntry: { href: "/popups/leads", labelKey: "shell.navigation.popupLeads" },
      activeGroup: { key: "popups" }
    });
    expect(location("/popups/leads/lead-123")).toMatchObject({
      activeEntry: { href: "/popups/leads", labelKey: "shell.navigation.popupLeads" },
      activeGroup: { key: "popups" }
    });
  });

  it("places separate Features and Blogs groups immediately after Pages", () => {
    expect(sidebarGroups.slice(0, 3).map(({ key }) => key)).toEqual(["pages", "features", "blogs"]);
    expect(sidebarGroups.some(({ key }) => key === "content-collections")).toBe(false);
    expect(sidebarGroups[1]?.items.map(({ href }) => href)).toEqual([
      "/features",
      "/features/new",
      "/features/categories"
    ]);
    expect(sidebarGroups[2]?.items.map(({ href }) => href)).toEqual([
      "/blogs",
      "/blogs/new",
      "/blogs/categories",
      "/blogs/tags"
    ]);
  });

  it("resolves taxonomy routes to their own top-level groups", () => {
    expect(location("/blogs/tags")).toMatchObject({
      activeEntry: { href: "/blogs/tags", labelKey: "shell.navigation.blogTags" },
      activeAncestors: [],
      activeGroup: { key: "blogs" }
    });
    expect(location("/content/onboarding/videos/new").activeEntry).toBeNull();
    expect(location("/content/faqs").activeEntry).toBeNull();
  });

  it("builds breadcrumbs from the same navigation source", () => {
    expect(buildAdminBreadcrumbs(location("/pricing/comparison-table"), en)).toEqual([
      { label: "Admin", href: "/dashboard" },
      { label: "Pricing" },
      { label: "Comparison Table", href: "/pricing/comparison-table" }
    ]);
  });

  it("includes the collection parent in child-page breadcrumbs", () => {
    expect(buildAdminBreadcrumbs(location("/features/categories"), en)).toEqual([
      { label: "Admin", href: "/dashboard" },
      { label: "Features" },
      { label: "Feature Categories", href: "/features/categories" }
    ]);
  });

  it("does not duplicate Dashboard in the direct-route breadcrumb", () => {
    expect(buildAdminBreadcrumbs(location("/dashboard"), en)).toEqual([
      { label: "Admin", href: "/dashboard" },
      { label: "Dashboard" }
    ]);
  });

  it("translates breadcrumbs at render time without changing route matching", () => {
    expect(buildAdminBreadcrumbs(location("/pricing/comparison-table"), ar)).toEqual([
      { label: "الإدارة", href: "/dashboard" },
      { label: "الأسعار" },
      { label: "جدول المقارنة", href: "/pricing/comparison-table" }
    ]);
  });
});
