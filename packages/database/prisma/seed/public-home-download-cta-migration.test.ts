import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  migratePublicHomeDownloadCtaV2,
  migratePublicHomeDownloadCtaV3,
  publicHomeDownloadCtaV2MigrationKey,
  publicHomeDownloadCtaV3MigrationKey
} from "./public-home-download-cta-migration.ts";

const mediaIds = {
  devicesMediaId: "media-devices"
};

function state(
  key: "app_store_links" | "cta_banner",
  preset: "storeDownload" | "default"
): PublicHomeBatch1WidgetState {
  return {
    key,
    config: { presentation: { background: "gradientGlow", preset } },
    contentAr: {},
    contentEn: {}
  };
}

describe("Home download and CTA seed migration", () => {
  it("replaces the coded store visual with the selected device media", () => {
    const current = state("app_store_links", "storeDownload");
    current.contentEn = { title: "Take Taskedin Everywhere", visual: { desktopTitle: "Legacy" } };
    current.contentAr = { title: "خذ Taskedin معك", visual: { desktopTitle: "قديم" } };

    const result = migratePublicHomeDownloadCtaV2(current, mediaIds);

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      mediaId: "media-devices",
      presentation: { background: "none", preset: "storeDownload" },
      seedMigrations: { [publicHomeDownloadCtaV2MigrationKey]: true }
    });
    expect(result.contentEn).toMatchObject({
      mediaAlt: "Taskedin workspace shown across desktop, laptop, tablet, and mobile devices."
    });
    expect(result.contentAr).toMatchObject({
      mediaAlt: "مساحة عمل Taskedin معروضة على سطح المكتب والحاسوب والجهاز اللوحي والجوال."
    });
    expect(result.contentEn).not.toHaveProperty("visual");
    expect(result.contentAr).not.toHaveProperty("visual");
  });

  it("preserves selected Admin media while removing an obsolete visual model", () => {
    const current = state("app_store_links", "storeDownload");
    current.config.mediaId = "admin-devices";
    current.config.appStoreBadgeMediaId = "admin-apple";
    current.contentEn = { mediaAlt: "Admin alt", visual: { desktopTitle: "Legacy" } };

    const result = migratePublicHomeDownloadCtaV2(current, mediaIds);

    expect(result.config.mediaId).toBe("admin-devices");
    expect(result.config.appStoreBadgeMediaId).toBe("admin-apple");
    expect(result.contentEn.mediaAlt).toBe("Admin alt");
    expect(result.contentEn).not.toHaveProperty("visual");
  });

  it("upgrades the legacy CTA support note and runs once", () => {
    const current = state("cta_banner", "default");
    current.contentEn = { supportNote: "TBD - External support link to be configured" };
    current.contentAr = { supportNote: "بانتظار إعداد رابط الدعم الخارجي الرسمي." };

    const result = migratePublicHomeDownloadCtaV2(current, mediaIds);

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      presentation: { background: "none", preset: "default" },
      primaryCtaLink: "/contact-us",
      seedMigrations: { [publicHomeDownloadCtaV2MigrationKey]: true }
    });
    expect(result.contentEn.supportNote).toBe(
      "Get product guidance, setup help, and answers when you need them."
    );
    expect(result.contentAr.supportNote).toBe(
      "احصل على إرشادات للمنتج ومساعدة في الإعداد وإجابات وقتما تحتاجها."
    );
    expect(migratePublicHomeDownloadCtaV2(result, mediaIds).changed).toBe(false);
  });

  it("does not add a legacy primary link when a managed external destination exists", () => {
    const current = state("cta_banner", "default");
    current.config.primaryCtaExternalLinkKey = "app_support_form";

    const result = migratePublicHomeDownloadCtaV2(current, mediaIds);

    expect(result.config.primaryCtaExternalLinkKey).toBe("app_support_form");
    expect(result.config).not.toHaveProperty("primaryCtaLink");
  });

  it("removes only the recognized conflicting Home CTA fallback", () => {
    const current = state("cta_banner", "default");
    current.config = {
      ...current.config,
      primaryCtaExternalLinkKey: "app_support_form",
      primaryCtaLink: "/contact-us",
      seedMigrations: { [publicHomeDownloadCtaV2MigrationKey]: true }
    };

    const result = migratePublicHomeDownloadCtaV3(current);

    expect(result.changed).toBe(true);
    expect(result.config.primaryCtaExternalLinkKey).toBe("app_support_form");
    expect(result.config).not.toHaveProperty("primaryCtaLink");
    expect(result.config.seedMigrations).toMatchObject({
      [publicHomeDownloadCtaV2MigrationKey]: true,
      [publicHomeDownloadCtaV3MigrationKey]: true
    });
    expect(migratePublicHomeDownloadCtaV3(result).changed).toBe(false);
  });

  it("preserves customized Home CTA destination combinations", () => {
    const current = state("cta_banner", "default");
    current.config = {
      ...current.config,
      primaryCtaExternalLinkKey: "custom_support",
      primaryCtaLink: "/custom-contact",
      seedMigrations: { [publicHomeDownloadCtaV2MigrationKey]: true }
    };

    expect(migratePublicHomeDownloadCtaV3(current)).toEqual({
      ...current,
      changed: false
    });
  });

  it("ignores unrelated Home blocks", () => {
    const current: PublicHomeBatch1WidgetState = {
      key: "benefits",
      config: { presentation: { preset: "mediaSplit" } },
      contentAr: {},
      contentEn: {}
    };

    expect(migratePublicHomeDownloadCtaV2(current, mediaIds)).toEqual({
      ...current,
      changed: false
    });
  });
});
