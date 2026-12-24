import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../database/prisma.service.js";
import { collectPublicMediaIds } from "../../public/public-media.js";
import { SectionWriteValidationService } from "./section-write-validation.service.js";

const id = "11111111-1111-4111-8111-111111111111";
const cover = "22222222-2222-4222-8222-222222222222";
const image = { id, publicUrl: "/uploads/image.webp", mimeType: "image/webp" };
const input = {
  rendererDefinitionId: "renderer",
  contentAr: { html: "<p>تجربة</p>" },
  contentEn: { html: "<p>Article</p>" },
  config: { localPlaceholder: true }
};

function harness(key = "blog_post_content") {
  const media = vi.fn().mockResolvedValue([image, { ...image, id: cover }]);
  const prisma = {
    widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key }) },
    mediaFile: { findMany: media }
  };
  const service = new SectionWriteValidationService(prisma as unknown as PrismaService);
  return { service, media };
}

describe("article section validation", () => {
  it("validates guide images and rich text, excluding post-specific settings", async () => {
    const { service, media } = harness("feature_guide");
    const draft = {
      ...input,
      config: { showToc: true, showCopyLink: true },
      contentEn: { figures: [{ mediaId: id, html: "<h3>Step</h3><script>alert(1)</script>" }] }
    };
    const result = await service.validate(draft);
    expect(result.contentEn.figures).toEqual([{ mediaId: id, html: "<h3>Step</h3>" }]);
    expect(result.contentAr).toEqual(input.contentAr);
    expect(media).toHaveBeenCalledTimes(1);
    await expect(service.validate({ ...draft, config: { showTags: true } })).rejects.toThrow(
      BadRequestException
    );
  });
  it("retains legacy localized text and settings without adding default fields or loading media", async () => {
    const { service, media } = harness();
    expect(await service.validate(input)).toEqual({
      contentAr: input.contentAr,
      contentEn: input.contentEn,
      config: input.config
    });
    expect(media).not.toHaveBeenCalled();
  });

  it("sanitizes each segment, preserves independent figures and resolves images once", async () => {
    const { service, media } = harness();
    const config = {
      coverMediaId: cover,
      showToc: false,
      showTags: true,
      showCopyLink: false,
      author: "Author",
      publishDate: "2026-12-13"
    };
    const ar = { mediaId: id, alt: "صورة", caption: "شرح" };
    const result = await service.validate({
      ...input,
      config,
      contentAr: {
        tocLabel: "الفهرس",
        html: '<h2 onclick="bad()">عنوان</h2><img src="/uploads/file.png">',
        figures: [{ ...ar, html: '<p style="color:red">نص</p><script>alert(1)</script>' }]
      },
      contentEn: {
        ...input.contentEn,
        copyLabel: "Copy",
        copiedLabel: "Copied",
        figures: [{ mediaId: id }, { mediaId: id, html: "<blockquote>Text</blockquote>" }]
      }
    });
    expect(result.config).toEqual(config);
    expect(result.contentAr).toEqual({
      tocLabel: "الفهرس",
      html: "<h2>عنوان</h2>",
      figures: [{ ...ar, html: "<p>نص</p>" }]
    });
    expect(result.contentEn).toMatchObject({
      html: input.contentEn.html,
      copyLabel: "Copy",
      copiedLabel: "Copied",
      figures: [{ mediaId: id }, { mediaId: id, html: "<blockquote>Text</blockquote>" }]
    });
    expect(media).toHaveBeenCalledTimes(1);
    expect(media).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [cover, id] }, deletedAt: null }
      })
    );
    expect(collectPublicMediaIds(result).sort()).toEqual([id, cover]);
  });

  it.each(["feature_guide", "blog_post_content"])(
    "checks all assets of each %s row, preserving sanitized prose",
    async (key) => {
      const { service, media } = harness(key);
      const clip = { ...image, id: cover, publicUrl: "/uploads/intro.mp4", mimeType: "video/mp4" };
      media.mockResolvedValue([image, clip]);
      const companions = [{ mediaId: cover, alt: "Video" }, { mediaId: id }, { mediaId: cover }];
      const draft = {
        ...input,
        config: {},
        contentEn: {
          figures: [
            { mediaId: id, companions, html: "<p>Notes</p><iframe></iframe>" },
            ...Array.from({ length: 21 }, () => ({ mediaId: cover }))
          ]
        }
      };
      const result = await service.validate(draft);
      expect(result.contentEn.figures).toHaveLength(22);
      expect(result.contentEn.figures).toMatchObject([
        { mediaId: id, companions, html: "<p>Notes</p>" },
        ...draft.contentEn.figures.slice(1)
      ]);
      expect(collectPublicMediaIds(result)).toEqual([id, cover]);
      expect(media).toHaveBeenCalledTimes(1);
      media.mockResolvedValueOnce([image]);
      await expect(service.validate(draft)).rejects.toMatchObject({
        response: {
          issues: expect.arrayContaining([
            { code: "INVALID_ID", path: "contentEn.figures.0.companions.0.mediaId" }
          ])
        }
      });
    }
  );
  it("keeps video out of the cover even when the same asset is allowed inline", async () => {
    const { service, media } = harness();
    media.mockResolvedValue([
      { ...image, publicUrl: "/uploads/intro.webm", mimeType: "video/webm" }
    ]);
    await expect(
      service.validate({
        ...input,
        config: { coverMediaId: id },
        contentAr: { figures: [{ mediaId: id }] }
      })
    ).rejects.toMatchObject({
      response: { issues: [{ code: "INVALID_ID", path: "config.coverMediaId" }] }
    });
  });
  it.each<Record<string, unknown>>([
    { figures: [{ mediaId: "../uploads/a" }] },
    { figures: [{ mediaId: id, src: "https://example.test" }] },
    { figures: [{ mediaId: id, caption: "x".repeat(1001) }] },
    { figures: Array.from({ length: 201 }, () => ({ mediaId: id })) },
    {
      figures: Array.from({ length: 101 }, () => ({ mediaId: id, companions: [{ mediaId: id }] }))
    },
    { figures: [{ mediaId: id, companions: Array.from({ length: 4 }, () => ({ mediaId: id })) }] },
    { figures: [{ mediaId: id, companions: [{ mediaId: id, html: "<p>Hidden</p>" }] }] },
    { figures: [{ mediaId: id, companions: [{ mediaId: id, url: "/uploads/unsafe" }] }] },
    { html: "a".repeat(60_000), figures: [{ mediaId: id, html: "b".repeat(40_001) }] },
    { html: "&".repeat(21_000) },
    { html: 42 },
    { constructor: { unsafe: true } },
    { arbitraryCss: "p{}" }
  ])("rejects invalid content before any media query, case %#", async (contentEn) => {
    const { service, media } = harness();
    await expect(service.validate({ ...input, contentEn })).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(media).not.toHaveBeenCalled();
  });

  it.each([{ showToc: 1 }, { showTags: "yes" }, { unknown: true }, { coverMediaId: "path" }])(
    "rejects invalid article config, case %#",
    async (config) => {
      await expect(harness().service.validate({ ...input, config })).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
  );

  it.each([[], [{ ...image, mimeType: "application/pdf" }], [{ ...image, publicUrl: null }]])(
    "reports unavailable, non-image and private references without exposing data, case %#",
    async (...rows) => {
      const { service, media } = harness();
      media.mockResolvedValueOnce(rows);
      await expect(
        service.validate({ ...input, contentEn: { figures: [{ mediaId: id }] } })
      ).rejects.toMatchObject({
        response: {
          code: "SECTION_CONTENT_VALIDATION_FAILED",
          issues: [{ code: "INVALID_ID", path: "contentEn.figures.0.mediaId" }]
        }
      });
    }
  );

  it("keeps original managed hero fields and validates optional overrides", async () => {
    const { service, media } = harness("inner_hero");
    const contentAr = {
      title: "عنوان",
      description: "مقدمة",
      titleOverride: "مقال",
      descriptionOverride: "**وصف**"
    };
    const hero = { ...input, contentAr, contentEn: {}, config: { showBreadcrumbs: true } };
    expect((await service.validate(hero)).contentAr).toEqual(contentAr);
    await expect(
      service.validate({ ...hero, contentEn: { titleOverride: {} } })
    ).rejects.toBeInstanceOf(BadRequestException);
    media.mockResolvedValueOnce([]);
    await expect(service.validate({ ...hero, config: { mediaId: id } })).rejects.toMatchObject({
      response: {
        code: "SECTION_CONFIG_VALIDATION_FAILED",
        issues: [{ code: "INVALID_ID", path: "config.mediaId" }]
      }
    });
  });
});
