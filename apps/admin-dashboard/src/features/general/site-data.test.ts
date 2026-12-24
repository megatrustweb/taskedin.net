import { defaultMaintenanceBlock } from "@taskedin/shared-types-validation";
import { localInputInstant, localScheduleInput } from "../../lib/local-date";
import { describe, expect, it } from "vitest";
import type { ExternalLink, SiteSettings, BrandingSnapshot } from "../../lib/types";
import { filteredLinks, initialLink, linkPatch } from "./link-draft";
import { generalPatch, invalidSiteSettings, requiresConfirmation } from "./site-data";
import { generalTabs, generalTab } from "./general-tabs";

const version = "2026-12-17T10:00:00.000Z";
const site: SiteSettings = {
  id: "site",
  defaultLanguage: "AR",
  updatedAt: version,
  maintenanceMode: false,
  siteUrl: "https://test.example",
  sitemapEnabled: true
};
const branding: BrandingSnapshot = {
  id: "brand",
  updatedAt: version,
  brandNameEn: "Brand",
  headerConfig: { actions: [] },
  themeConfig: { version: 1 }
};
const destination: ExternalLink = {
  id: "news",
  key: "news",
  type: "SOCIAL",
  labelAr: "الأخبار",
  labelEn: "News",
  url: "https://news.example",
  visibleInAr: true,
  visibleInEn: true,
  openInNewTab: true,
  status: "ACTIVE",
  ordering: 0,
  updatedAt: version
};

describe("General tabs", () => {
  it("edits the maintenance notice independently and requires confirmation before changing site visibility", () => {
    const base = {
      kind: "site" as const,
      value: { ...site, maintenanceBlock: defaultMaintenanceBlock }
    };
    const maintenanceBlock = {
      ...defaultMaintenanceBlock,
      showCountdown: true,
      returnAt: localInputInstant("2031-05-16T08:30")
    };
    expect(localScheduleInput(maintenanceBlock.returnAt)).toBe("2031-05-16T08:30");
    expect(localInputInstant("")).toBeNull();
    expect(localInputInstant("2031-02-30T12:00")).toBeNull();
    const draft = { ...base, value: { ...site, maintenanceBlock } };
    expect(invalidSiteSettings(draft)).toBeUndefined();
    expect(generalPatch(base, base)).not.toHaveProperty("maintenanceBlock");
    expect(generalPatch(draft, base)).toMatchObject({
      maintenanceBlock,
      expectedUpdatedAt: version,
      maintenanceMode: false
    });
    expect(requiresConfirmation(draft, base)).toBe(false);
    expect(
      requiresConfirmation({ ...draft, value: { ...draft.value, maintenanceMode: true } }, base)
    ).toBe(true);
    expect(
      invalidSiteSettings({
        ...draft,
        value: { ...site, maintenanceBlock: { ...maintenanceBlock, returnAt: null } }
      })
    ).toBe("general.maintenance.invalid");
  });
  it("keeps derived API addresses in sync and leaves independent addresses alone", () => {
    const value = {
      ...site,
      apiUrl: "https://test.example/api/v1",
      adminUrl: "https://admin.example"
    };
    const previous = { kind: "site" as const, value };
    const next = { kind: "site" as const, value: { ...value, siteUrl: "https://new.example" } };
    expect(generalPatch(previous, previous)).not.toHaveProperty("siteUrl");
    expect(generalPatch(next, previous)).toMatchObject({
      siteUrl: "https://new.example",
      apiUrl: null
    });
    expect(generalPatch(next, previous)).not.toHaveProperty("adminUrl");
    const custom = { ...next, value: { ...next.value, apiUrl: "https://custom.example/api/v1" } };
    expect(generalPatch(custom, previous)).toMatchObject({ apiUrl: custom.value.apiUrl });
    expect(
      generalPatch(custom, { ...previous, value: { ...value, apiUrl: custom.value.apiUrl } })
    ).not.toHaveProperty("apiUrl");
  });

  it("accepts published origins and the API path but rejects paths on the site and Admin fields", () => {
    const value = {
      ...site,
      adminUrl: "https://admin.example",
      apiUrl: "https://test.example/api/v1"
    };
    expect(invalidSiteSettings({ kind: "site", value })).toBeUndefined();
    for (const patch of [
      { siteUrl: "https://test.example/subpath" },
      { adminUrl: "https://admin.example/dashboard" },
      { apiUrl: "https://test.example" }
    ]) {
      expect(invalidSiteSettings({ kind: "site", value: { ...value, ...patch } })).toBe(
        "general.urlInvalid"
      );
    }
  });
  it("keeps the expected tab order and rejects route aliases outside the registry", () => {
    expect(generalTabs.map((item) => item.id)).toEqual([
      "branding",
      "site",
      "external-links",
      "seo",
      "sitemap",
      "robots",
      "analytics"
    ]);
    expect(generalTab("anything-else")).toBeUndefined();
  });
  it("only patches changed branding values and keeps the header editor independent", () => {
    const previous = { kind: "branding" as const, value: branding };
    const value = { ...branding, brandNameAr: "الاسم", headerConfig: { actions: ["ignore"] } };
    expect(generalPatch({ ...previous, value }, previous)).toEqual({
      expectedUpdatedAt: version,
      brandNameAr: "الاسم"
    });
  });
  it("sends only the current tab and asks for confirmation for disruptive changes", () => {
    const previous = { kind: "site" as const, value: site };
    const next = { kind: "sitemap" as const, value: { ...site, sitemapEnabled: false } };
    expect(generalPatch(next, previous)).toEqual({
      expectedUpdatedAt: version,
      sitemapEnabled: false
    });
    expect(requiresConfirmation(next, previous)).toBe(true);
    expect(
      requiresConfirmation({ ...previous, value: { ...site, defaultLanguage: "EN" } }, previous)
    ).toBe(true);
    expect(
      requiresConfirmation({ kind: "robots", value: { ...site, robotsTxt: "/" } }, previous)
    ).toBe(true);
    expect(
      requiresConfirmation(
        { kind: "robots", value: { ...site, robotsTxt: "/directory" } },
        previous
      )
    ).toBe(false);
    expect(generalPatch(previous, previous)).toMatchObject({ defaultLanguage: "ar" });
    const landing = { kind: "site" as const, value: { ...site, landingPageId: "published-page" } };
    expect(requiresConfirmation(landing, previous)).toBe(true);
    expect(generalPatch(landing, previous)).toMatchObject({ landingPageId: "published-page" });
    expect(generalPatch(previous, landing)).toMatchObject({ landingPageId: null });
    expect(
      generalPatch({ kind: "analytics", value: { ...site, analyticsEvents: ["forms"] } }, previous)
    ).toMatchObject({ analyticsEvents: ["forms"] });
  });
  it("validates crawler paths and only enables explicit analytics providers with an identifier", () => {
    expect(
      invalidSiteSettings({
        kind: "robots",
        value: { ...site, robotsTxt: "Sitemap: https://elsewhere.example" }
      })
    ).toBe("general.invalidPaths");
    expect(
      invalidSiteSettings({ kind: "analytics", value: { ...site, analyticsMode: "gtm" } })
    ).toBe("general.invalidId");
    expect(
      invalidSiteSettings({ kind: "analytics", value: { ...site, analyticsMode: "off" } })
    ).toBeUndefined();
  });
  it("preserves referenced keys and uses versioned archive updates", () => {
    const data = initialLink({ item: destination, mode: "archive" });
    expect(linkPatch(data, destination)).toMatchObject({
      key: "news",
      status: "ARCHIVED",
      expectedUpdatedAt: version
    });
    expect(linkPatch({ ...data, key: "other" }, destination)).toBeUndefined();
    expect(linkPatch({ ...data, status: "ACTIVE", url: " " }, destination)).toBeUndefined();
  });
  it("searches both labels and respects combined filters and stable sort keys", () => {
    const entries = [destination, { ...destination, key: "updates", status: "DRAFT" as const }];
    const filters = {
      locale: "en",
      type: "SOCIAL",
      status: "ACTIVE",
      search: "الأخبار",
      label: (d: ExternalLink) => d.labelEn || d.key,
      typeName: (kind: string) => kind,
      sort: { columnId: "key", direction: "ascending" as const }
    };
    expect(filteredLinks(entries, filters)).toEqual([destination]);
    expect(
      filteredLinks(entries, {
        ...filters,
        search: "nEwS",
        status: "",
        sort: { columnId: "key", direction: "descending" }
      }).map((item) => item.key)
    ).toEqual(["updates", "news"]);
    expect(entries[0]).toBe(destination);
  });
});
