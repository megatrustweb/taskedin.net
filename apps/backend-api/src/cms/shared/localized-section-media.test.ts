import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { collectPublicMediaIds } from "../../public/public-media.js";
import { normalizeSectionContent } from "./section-content-validation.js";
import { normalizeSectionConfig } from "./section-config-validation.js";
import { SectionWriteValidationService } from "./section-write-validation.service.js";

const mediaIdEn = "11111111-1111-4111-8111-111111111111";
const mediaIdAr = "22222222-2222-4222-8222-222222222222";
const localizedImages = [{ path: ["mediaId"], mediaIdAr, mediaIdEn }];

describe("localized section media", () => {
  it("round trips localized captions and rejects unsupported media properties", () => {
    const text = {
      id: mediaIdEn,
      altTextEn: "Alt",
      altTextAr: "بديل",
      captionAr: "شرح",
      captionEn: "Caption"
    };
    const config = { coverMediaId: mediaIdEn, mediaText: [text] };
    expect(normalizeSectionConfig("blog_post_content", config)).toEqual(config);
    expect(() =>
      normalizeSectionConfig("blog_post_content", {
        ...config,
        mediaText: [{ ...text, src: "other" }]
      })
    ).toThrow(BadRequestException);
  });
  it("allows only synchronized gallery icons in pricing steps", () => {
    const config = { presentation: { widgetKey: "how_it_works", preset: "pricingExplainer" } };
    const steps = [{ id: "first", iconKey: "calendar" }];
    expect(normalizeSectionContent("how_it_works", { steps }, { steps }, config)).toMatchObject({
      contentEn: { steps }
    });
    expect(() =>
      normalizeSectionContent(
        "how_it_works",
        { steps },
        { steps: [{ id: "first", iconKey: "settings" }] },
        config
      )
    ).toThrow(BadRequestException);
    const invalid = { steps: [{ id: "first", iconKey: "unknown" }] };
    expect(() => normalizeSectionContent("how_it_works", invalid, invalid, config)).toThrow(
      BadRequestException
    );
  });
  it.each(["blogsIndexCta", "featuresIndex", "pricingCta"])(
    "preserves both action rows with synchronized icons in %s",
    (preset) => {
      const config = { presentation: { widgetKey: "cta_banner", preset } };
      const en = {
        supportNote: "Try it",
        benefits: [{ id: "one", iconColor: "#7957a1", label: "Tasks" }]
      };
      const ar = { supportNote: "جرّبها", benefits: [{ ...en.benefits[0], label: "المهام" }] };
      expect(normalizeSectionContent("cta_banner", ar, en, config)).toMatchObject({
        contentAr: ar,
        contentEn: en
      });
      expect(() =>
        normalizeSectionContent("cta_banner", { ...ar, benefits: [] }, en, config)
      ).toThrow(BadRequestException);
    }
  );
  it("keeps strict renderer settings and validates image paths separately", () => {
    const config = {
      coverMediaId: mediaIdEn,
      localizedImages: [{ ...localizedImages[0], path: ["coverMediaId"] }]
    };
    expect(normalizeSectionConfig("blog_post_content", config)).toEqual(config);
    expect(() => normalizeSectionConfig("blog_post_content", { ...config, unknown: true })).toThrow(
      BadRequestException
    );
    expect(() =>
      normalizeSectionConfig("inner_hero", {
        localizedImages: [{ path: ["title"], mediaIdAr }]
      })
    ).toThrow(BadRequestException);
  });

  it("includes all locale overrides in both preview and public media discovery", () => {
    expect(
      collectPublicMediaIds({
        config: {
          mediaId: mediaIdEn,
          localizedImages: [
            ...localizedImages,
            { path: ["logos", "logo", "mediaId"], mediaIdAr: "nested" }
          ]
        }
      })
    ).toEqual([mediaIdEn, mediaIdAr, "nested"]);
  });

  it("validates shared About badge images even when no gallery icon is selected", async () => {
    const row = { id: mediaIdEn, publicUrl: "/uploads/badge.webp", mimeType: "image/webp" };
    const prisma = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "cta_banner" }) },
      mediaFile: { findMany: vi.fn().mockResolvedValue([row]) }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const content = (label: string, iconMediaId: string) => ({
      badges: [{ id: "time", label, iconMediaId }]
    });
    const input = {
      rendererDefinitionId: "renderer",
      config: {
        presentation: {
          widgetKey: "cta_banner",
          preset: "aboutCta",
          motion: "reveal",
          intensity: 35
        }
      },
      contentAr: content("الوقت", mediaIdEn),
      contentEn: content("Time", mediaIdEn)
    };
    const saved = await service.validate(input);
    expect(collectPublicMediaIds(saved)).toEqual([mediaIdEn]);
    expect(saved.contentAr).toEqual(input.contentAr);
    await expect(
      service.validate({ ...input, contentAr: content("الوقت", mediaIdAr) })
    ).rejects.toBeInstanceOf(BadRequestException);
    const invalid = content("Time", "/untrusted.png");
    await expect(
      service.validate({ ...input, contentAr: invalid, contentEn: invalid })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledTimes(1);
    for (const rows of [[], [{ ...row, mimeType: "application/pdf" }]]) {
      prisma.mediaFile.findMany.mockResolvedValueOnce(rows);
      await expect(service.validate(input)).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it("rejects missing images, deleted files and non-image overrides at the write boundary", async () => {
    const config = { mediaId: mediaIdEn, localizedImages };
    const row = { id: mediaIdEn, publicUrl: "/uploads/one.webp", mimeType: "image/webp" };
    const arabic = { ...row, id: mediaIdAr };
    const prisma = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "inner_hero" }) },
      mediaFile: { findMany: vi.fn().mockResolvedValue([row, arabic]) }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const input = { rendererDefinitionId: "renderer", config, contentEn: {}, contentAr: {} };
    await expect(service.validate(input)).resolves.toMatchObject({ config });
    for (const invalid of [
      [row],
      [row, { ...arabic, deletedAt: new Date() }],
      [row, { ...arabic, mimeType: "application/pdf" }]
    ]) {
      prisma.mediaFile.findMany.mockResolvedValueOnce(invalid);
      await expect(service.validate(input)).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});
