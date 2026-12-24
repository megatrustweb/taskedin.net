import { defaultMaintenanceBlock } from "@taskedin/shared-types-validation";
import { siteOptions } from "./site-settings.js";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { SettingsService } from "./settings.service.js";
import { UpdateBrandingSettingsDto } from "./dto/settings.dto.js";
import { PUBLIC_BOOTSTRAP_CACHE_KEY } from "../common/cache/public-read-cache.service.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";

function createHarness() {
  const prisma = {
    page: { findFirst: vi.fn() },
    publicRedirect: { findFirst: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn(async (work) => work(prisma)),
    siteSettings: {
      updateManyAndReturn: vi.fn().mockResolvedValue([{ id: "site_1" }]),
      upsert: vi.fn().mockResolvedValue({ id: "site_1" })
    },
    brandingSettings: {
      updateManyAndReturn: vi.fn(),
      upsert: vi.fn().mockResolvedValue({ id: "brand_1" })
    },
    externalLink: {
      findUnique: vi.fn().mockResolvedValue({ key: "trial", id: "external_1" }),
      updateManyAndReturn: vi.fn().mockResolvedValue([{ id: "external_1" }]),
      create: vi.fn().mockResolvedValue({ id: "external_1" }),
      update: vi.fn().mockResolvedValue({ id: "external_1" })
    }
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit_1" }) };
  const cache = { invalidate: vi.fn() };
  const service = new SettingsService(
    prisma as unknown as ConstructorParameters<typeof SettingsService>[0],
    audit as unknown as ConstructorParameters<typeof SettingsService>[1],
    cache as unknown as ConstructorParameters<typeof SettingsService>[2]
  );

  return { audit, cache, prisma, service };
}

describe("SettingsService public presentation settings", () => {
  const version = "2026-12-17T13:25:20.122Z";
  it("keeps the visitor block private while off and audits the versioned draft without changing mode", async () => {
    const { service, prisma, audit, cache } = createHarness();
    const maintenanceBlock = {
      ...defaultMaintenanceBlock,
      titleAr: "تحديث",
      showCountdown: true,
      returnAt: "2029-12-25T00:00:00.000Z"
    };
    const row = {
      id: "site_1",
      maintenanceMode: false,
      updatedAt: new Date(version),
      settingsJson: { analyticsMode: "off", unrelated: true }
    };
    prisma.siteSettings.upsert.mockResolvedValue(row);
    prisma.siteSettings.updateManyAndReturn.mockImplementation(async ({ data }) => [
      Object.assign(
        row,
        Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined))
      )
    ]);
    await expect(service.updateSite({ maintenanceBlock })).rejects.toThrow(BadRequestException);
    await expect(
      service.updateSite({
        expectedUpdatedAt: version,
        maintenanceBlock: { ...maintenanceBlock, script: "unapproved" }
      })
    ).rejects.toThrow(BadRequestException);
    expect(prisma.siteSettings.updateManyAndReturn).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    const saved = await service.updateSite(
      { expectedUpdatedAt: version, maintenanceBlock },
      "editor"
    );
    expect(saved).toMatchObject({ maintenanceBlock, maintenanceMode: false });
    expect(row.settingsJson).toMatchObject({
      analyticsMode: "off",
      unrelated: true,
      maintenanceBlock
    });
    expect(siteOptions(row.settingsJson)).not.toHaveProperty("maintenanceBlock");
    expect(siteOptions(row.settingsJson, true)).toHaveProperty(
      "maintenanceBlock",
      maintenanceBlock
    );
    expect(siteOptions({ maintenanceBlock: { version: 2 } }, true)).not.toHaveProperty(
      "maintenanceBlock"
    );
    prisma.siteSettings.updateManyAndReturn.mockResolvedValueOnce([]);
    await expect(
      service.updateSite({ expectedUpdatedAt: version, maintenanceBlock })
    ).rejects.toMatchObject({ status: 409 });
    expect(audit.write).toHaveBeenCalledOnce();
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("uses deployed origin fallbacks without rewriting the saved record and rejects workstation addresses", async () => {
    const { service, prisma, audit, cache } = createHarness();
    const row = {
      id: "site_1",
      updatedAt: new Date(version),
      siteUrl: "http://localhost:3000",
      apiUrl: "http://localhost:4000/api/v1",
      adminUrl: "http://localhost:3001"
    };
    prisma.siteSettings.upsert.mockResolvedValue(row);
    prisma.siteSettings.updateManyAndReturn.mockImplementation(async ({ data }) => [
      { ...row, ...data }
    ]);
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("PUBLIC_SITE_URL", "https://old.example");
    vi.stubEnv("ADMIN_SITE_URL", "https://staff.example");
    try {
      expect(await service.site()).toMatchObject({
        siteUrl: "https://old.example",
        apiUrl: "https://old.example/api/v1",
        adminUrl: "https://staff.example"
      });
      await expect(service.updateSite({ siteUrl: "https://new.example" })).rejects.toThrow(
        BadRequestException
      );
      await expect(
        service.updateSite({ siteUrl: "https://localhost", expectedUpdatedAt: version })
      ).rejects.toMatchObject({ response: { code: "INVALID_SITE_ADDRESS" } });
      expect(prisma.siteSettings.updateManyAndReturn).not.toHaveBeenCalled();
      const saved = await service.updateSite(
        { siteUrl: "https://new.example/", expectedUpdatedAt: version },
        "editor"
      );
      expect(saved).toMatchObject({
        siteUrl: "https://new.example",
        apiUrl: "https://new.example/api/v1"
      });
      expect(prisma.siteSettings.updateManyAndReturn).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: row.id, updatedAt: new Date(version) },
          data: expect.objectContaining({ siteUrl: "https://new.example" })
        })
      );
      expect(audit.write).toHaveBeenCalledOnce();
      expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("sets and clears an audited bilingual landing page without clearing unrelated settings", async () => {
    const { service, prisma, audit } = createHarness();
    const row = {
      id: "site_1",
      defaultLanguage: "AR",
      updatedAt: new Date(version),
      settingsJson: { privateOption: true, analyticsMode: "off" }
    };
    prisma.siteSettings.upsert.mockResolvedValue(row);
    prisma.siteSettings.updateManyAndReturn.mockImplementation(async ({ data }) => [
      Object.assign(row, data)
    ]);
    prisma.page.findFirst.mockResolvedValue({
      id: "published",
      parentId: null,
      purpose: "STANDARD",
      slugAr: "المقالات",
      slugEn: "blogs"
    });
    const updated = await service.updateSite(
      { expectedUpdatedAt: version, landingPageId: "published", analyticsEvents: ["forms"] },
      "staff_1"
    );
    expect(updated).toMatchObject({
      landingPageId: "published",
      analyticsMode: "off",
      analyticsEvents: ["forms"]
    });
    expect(updated).not.toHaveProperty("privateOption");
    expect(
      prisma.publicRedirect.findFirst.mock.calls.map(([query]) => query.where.sourcePath)
    ).toEqual(["/المقالات", "/en/blogs"]);
    const cleared = await service.updateSite(
      { expectedUpdatedAt: row.updatedAt.toISOString(), landingPageId: null },
      "staff_1"
    );
    expect(cleared).not.toHaveProperty("landingPageId");
    expect(row.settingsJson).toMatchObject({ analyticsEvents: ["forms"], privateOption: true });
    expect(audit.write).toHaveBeenCalledTimes(2);
  });
  it("rejects missing pages, incomplete translations, versionless changes and redirects before writing", async () => {
    const { service, prisma, audit } = createHarness();
    const selection = { expectedUpdatedAt: version, landingPageId: "page" };
    await expect(service.updateSite({ landingPageId: null })).rejects.toThrow(BadRequestException);
    await expect(service.updateSite({ analyticsEvents: [] })).rejects.toThrow(BadRequestException);
    await expect(service.updateSite(selection)).rejects.toThrow(BadRequestException);
    const page = {
      id: "page",
      parentId: null,
      purpose: "STANDARD",
      slugAr: "المقالات",
      slugEn: ""
    };
    prisma.page.findFirst.mockResolvedValue(page);
    await expect(service.updateSite(selection)).rejects.toThrow(BadRequestException);
    prisma.page.findFirst.mockResolvedValue({ ...page, slugEn: "blogs" });
    prisma.publicRedirect.findFirst.mockResolvedValueOnce({ id: "redirect" });
    await expect(service.updateSite(selection)).rejects.toThrow(BadRequestException);
    expect(prisma.siteSettings.updateManyAndReturn).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });
  it("resets only legacy descriptions with the current branding version", async () => {
    const { service, prisma } = createHarness();
    await expect(service.updateBranding({ useLocalizedDescriptions: true })).rejects.toThrow(
      BadRequestException
    );
    prisma.brandingSettings.updateManyAndReturn.mockResolvedValue([{ id: "brand_1" }]);
    await service.updateBranding({ expectedUpdatedAt: version, useLocalizedDescriptions: true });
    expect(prisma.brandingSettings.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          defaultSeoDescription: null,
          footerDescriptionAr: null,
          footerDescriptionEn: null
        })
      })
    );
  });
  it("updates only configured SEO fields, keeps private server options and does not expose them", async () => {
    const { service, prisma, audit, cache } = createHarness();
    const row = {
      id: "site_1",
      updatedAt: new Date(version),
      settingsJson: { privateOption: true, analyticsMode: "off" }
    };
    prisma.siteSettings.upsert.mockResolvedValue(row);
    prisma.siteSettings.updateManyAndReturn.mockImplementation(async ({ data }) => [
      { ...row, ...data }
    ]);
    const updated = await service.updateSite(
      { expectedUpdatedAt: version, seo: { titlePatternEn: "{title} | {brand}" } },
      "staff_1"
    );
    expect(updated).not.toHaveProperty("settingsJson");
    expect(updated).toMatchObject({
      analyticsMode: "off",
      seo: { titlePatternAr: "", titlePatternEn: "{title} | {brand}" }
    });
    expect(prisma.siteSettings.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          settingsJson: expect.objectContaining({ privateOption: true, analyticsMode: "off" })
        }),
        where: { id: row.id, updatedAt: new Date(version) }
      })
    );
    expect(audit.write).toHaveBeenCalledOnce();
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });
  it("rejects stale site edits before audit and cache invalidation", async () => {
    const { service, prisma, audit, cache } = createHarness();
    prisma.siteSettings.updateManyAndReturn.mockResolvedValueOnce([]);
    await expect(
      service.updateSite({ expectedUpdatedAt: version, sitemapEnabled: false })
    ).rejects.toMatchObject({ status: 409 });
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });
  it.each([
    { seo: { script: "not allowed" } },
    { robotsTxt: "Disallow: https://elsewhere.example" },
    { siteUrl: "https://user@site.example" },
    { analyticsMode: "both" as const, ga4MeasurementId: "G-ABCD1" }
  ])("rejects invalid or incomplete settings %o", async (input) => {
    const { service, prisma } = createHarness();
    await expect(service.updateSite(input)).rejects.toThrow(BadRequestException);
    expect(prisma.siteSettings.updateManyAndReturn).not.toHaveBeenCalled();
  });
  const validate = (value: unknown) =>
    strictValidationPipe(UpdateBrandingSettingsDto).transform(value, { type: "body" });

  it.each([
    { expectedUpdatedAt: null },
    { expectedUpdatedAt: "2026-02-30T13:25:20.122Z" },
    { expectedUpdatedAt: "2026-12-17" },
    { expectedUpdatedAt: 42 },
    { updatedAt: version },
    { updatedById: "other" }
  ])("rejects invalid versions or server-managed fields %o", async (payload) => {
    await expect(validate(payload)).rejects.toThrow(BadRequestException);
  });

  it("saves only the first concurrent header edit at a given timestamp and returns its new snapshot", async () => {
    const { audit, cache, prisma, service } = createHarness();
    let current = new Date(version);
    const timestamp = vi.spyOn(Date, "now").mockReturnValue(current.getTime());
    prisma.brandingSettings.updateManyAndReturn.mockImplementation(async ({ where, data }) => {
      if (where.updatedAt.getTime() !== current.getTime()) return [];
      current = data.updatedAt;
      return [{ id: "brand_1", ...data }];
    });
    const dto = await validate({
      expectedUpdatedAt: version,
      headerConfig: { bannerText: { en: "News", ar: "أخبار" } }
    });
    try {
      const [first, second] = await Promise.allSettled([
        service.updateBranding(dto, "staff_1"),
        service.updateBranding({ ...dto, headerConfig: { actions: [] } }, "staff_2")
      ]);
      expect(first).toMatchObject({
        status: "fulfilled",
        value: { updatedAt: new Date(Date.parse(version) + 1), updatedById: "staff_1" }
      });
      expect(second).toMatchObject({
        status: "rejected",
        reason: { status: 409, response: { code: "SITE_STRUCTURE_CONFLICT" } }
      });
    } finally {
      timestamp.mockRestore();
    }
    expect(prisma.brandingSettings.updateManyAndReturn).toHaveBeenNthCalledWith(1, {
      where: { singletonKey: "brand", updatedAt: new Date(version) },
      data: {
        updatedById: "staff_1",
        updatedAt: current,
        headerConfig: expect.objectContaining({ bannerText: { en: "News", ar: "أخبار" } })
      }
    });
    expect(prisma.brandingSettings.upsert).not.toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalledExactlyOnceWith(
      {
        actorId: "staff_1",
        action: "settings.branding.update",
        entityId: "brand_1",
        entityType: "BrandingSettings"
      },
      prisma
    );
    expect(cache.invalidate).toHaveBeenCalledExactlyOnceWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("reports a serialization conflict without invalidating the bootstrap cache", async () => {
    const { cache, service, prisma, audit } = createHarness();
    prisma.$transaction.mockRejectedValueOnce({ code: "P2034" });
    await expect(
      service.updateBranding({ expectedUpdatedAt: version, headerConfig: {} })
    ).rejects.toMatchObject({ status: 409 });
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("does not announce a versioned write when its audit fails", async () => {
    const { cache, service, prisma, audit } = createHarness();
    prisma.brandingSettings.updateManyAndReturn.mockResolvedValue([{ id: "brand_1" }]);
    audit.write.mockRejectedValueOnce(new Error("audit failed"));
    await expect(
      service.updateBranding({ expectedUpdatedAt: version, headerConfig: {} })
    ).rejects.toThrow("audit failed");
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("normalizes provided theme and header objects before the branding write", async () => {
    const { audit, cache, prisma, service } = createHarness();

    await service.updateBranding(
      {
        brandNameEn: "Taskedin",
        themeConfig: {
          semanticColors: { primary: "#123456" }
        },
        headerConfig: {
          actions: [
            {
              id: "trial-action",
              label: { ar: "جرّب", en: "Try" },
              externalLinkKey: "free_trial"
            }
          ]
        }
      },
      "staff_1"
    );

    expect(prisma.brandingSettings.upsert).toHaveBeenCalledWith({
      where: { singletonKey: "brand" },
      update: {
        brandNameEn: "Taskedin",
        themeConfig: expect.objectContaining({
          version: 1,
          mode: "light",
          semanticColors: {
            primary: "#123456",
            secondary: "#6ebbb9",
            textPrimary: "#25212a",
            textMuted: "#6f6878",
            surface: "#ffffff",
            surfaceDefault: "#f8fafc",
            surfaceSoft: "#f7f5fa"
          },
          responsiveProfile: {
            breakpoints: { medium: 600, expanded: 840, large: 1200, extraLarge: 1600 }
          }
        }),
        headerConfig: {
          version: 1,
          mode: "light",
          actions: [
            {
              id: "trial-action",
              label: { ar: "جرّب", en: "Try" },
              externalLinkKey: "free_trial",
              emphasis: "primary",
              visibility: { ar: true, en: true }
            }
          ],
          mobileMenuLabel: { ar: "القائمة", en: "Menu" }
        },
        updatedById: "staff_1"
      },
      create: expect.objectContaining({
        singletonKey: "brand",
        brandNameEn: "Taskedin",
        updatedById: "staff_1"
      })
    });
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    expect(cache.invalidate.mock.invocationCallOrder[0]).toBeGreaterThan(
      audit.write.mock.invocationCallOrder[0] ?? 0
    );
  });

  it("preserves partial-update semantics when presentation objects are omitted", async () => {
    const { prisma, service } = createHarness();

    await service.updateBranding({ brandNameAr: "تاسكدن" }, "staff_1");

    const call = prisma.brandingSettings.upsert.mock.calls[0]?.[0];
    expect(call.update).toEqual({ brandNameAr: "تاسكدن", updatedById: "staff_1" });
    expect(call.create).toEqual({
      singletonKey: "brand",
      brandNameAr: "تاسكدن",
      updatedById: "staff_1"
    });
    expect(call.update).not.toHaveProperty("themeConfig");
    expect(call.update).not.toHaveProperty("headerConfig");
  });

  it.each([
    ["raw CSS", { themeConfig: { css: ":root { --brand: red; }" } }],
    ["font URL", { themeConfig: { fontUrl: "https://example.test/font.css" } }],
    ["raw HTML", { headerConfig: { html: "<nav>unsafe</nav>" } }],
    ["style data", { headerConfig: { style: { position: "fixed" } } }],
    ["script data", { headerConfig: { script: "alert(1)" } }],
    ["unknown fields", { themeConfig: { unknownThemeToken: true } }]
  ])("rejects %s before Prisma and audit writes", async (_label, dto) => {
    const { audit, cache, prisma, service } = createHarness();

    await expect(service.updateBranding(dto, "staff_1")).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(prisma.brandingSettings.upsert).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it("invalidates bootstrap after Site Settings and managed-link mutations", async () => {
    const { cache, service } = createHarness();

    await service.updateSite({ defaultLanguage: "en" }, "staff_1");
    await service.createExternalLink(
      {
        key: "trial",
        labelAr: "جرّب",
        labelEn: "Try",
        type: "FREE_TRIAL",
        url: "https://example.test/trial"
      },
      "staff_1"
    );
    await service.updateExternalLink(
      "external_1",
      { key: "trial", labelEn: "Start trial", type: "FREE_TRIAL" },
      "staff_1"
    );
    await service.disableExternalLink("external_1", "staff_1");

    expect(cache.invalidate).toHaveBeenCalledTimes(4);
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("does not invalidate bootstrap when persistence fails", async () => {
    const { cache, prisma, service } = createHarness();
    prisma.brandingSettings.upsert.mockRejectedValueOnce(new Error("write failed"));

    await expect(service.updateBranding({ brandNameEn: "Taskedin" }, "staff_1")).rejects.toThrow(
      "write failed"
    );

    expect(cache.invalidate).not.toHaveBeenCalled();
  });
});
