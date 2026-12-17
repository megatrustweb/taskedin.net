import { BadRequestException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";

import { SectionWriteValidationService } from "./section-write-validation.service.js";

describe("SectionWriteValidationService", () => {
  it.each(["featuresWheelV2", "showcaseSlider", "capabilityColumns", "useCasesSlider"])(
    "validates linked categories, shared fields and referenced media in %s",
    async (preset) => {
      const grid = preset === "featuresWheelV2" || preset === "showcaseSlider";
      const widgetKey = grid ? "cards_grid" : "feature_listing";
      const cardsKey = grid ? "cards_grid" : "featureHighlights";
      const categoryId = "11111111-1111-4111-8111-111111111111";
      const category = { id: "category-card", featureCategoryId: categoryId };
      const prisma = {
        widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: widgetKey }) },
        featureCategory: { count: vi.fn().mockResolvedValue(1) },
        mediaFile: { findMany: vi.fn().mockResolvedValue([]) }
      };
      const service = new SectionWriteValidationService(
        prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
      );
      const input = (fields: Record<string, unknown> = {}) => ({
        rendererDefinitionId: "renderer",
        config: { presentation: { widgetKey, preset } },
        contentAr: { [cardsKey]: [{ ...category, ...fields }] },
        contentEn: { [cardsKey]: [{ ...category, ...fields }] }
      });
      await expect(service.validate(input())).resolves.toMatchObject({
        contentAr: input().contentAr
      });
      expect(prisma.featureCategory.count).toHaveBeenCalledWith({
        where: { id: { in: [categoryId] } }
      });
      for (const fields of [
        { featurePageId: categoryId },
        { featurePresentationId: categoryId },
        { title: "stale" },
        { featureCategoryId: "bad-id" }
      ] as const) {
        await expect(service.validate(input(fields))).rejects.toBeInstanceOf(BadRequestException);
      }
      await expect(
        service.validate({
          ...input(),
          contentEn: input({ featureCategoryId: "22222222-2222-4222-8222-222222222222" }).contentEn
        })
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.validate(input({ [grid ? "imageMediaId" : "mediaId"]: "deleted-image" }))
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.mediaFile.findMany).toHaveBeenCalledOnce();
      prisma.featureCategory.count.mockResolvedValueOnce(0);
      await expect(service.validate(input())).rejects.toThrow("Select existing categories");
    }
  );

  it("accepts linked feature cards with synchronized valid references and rejects missing features", async () => {
    const featurePageId = "11111111-1111-4111-8111-111111111111";
    const featurePresentationId = "22222222-2222-4222-8222-222222222222";
    const prisma = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "cards_grid" }) },
      feature: { count: vi.fn().mockResolvedValue(1) },
      featureCardPresentation: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: featurePresentationId, feature: { pageId: featurePageId } }])
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const cards_grid = [{ id: "linked-feature", featurePageId }];
    const input = {
      rendererDefinitionId: "renderer_1",
      contentAr: { cards_grid },
      contentEn: { cards_grid },
      config: { presentation: { widgetKey: "cards_grid", preset: "featuresWheelV2" } }
    };
    await expect(service.validate(input)).resolves.toMatchObject({
      contentAr: { cards_grid },
      contentEn: { cards_grid }
    });
    expect(prisma.feature.count).toHaveBeenCalledWith({
      where: { pageId: { in: [featurePageId] }, page: { purpose: "FEATURE_DETAIL" } }
    });
    prisma.feature.count.mockResolvedValueOnce(0);
    await expect(service.validate(input)).rejects.toThrow("Select existing features");
    await expect(
      service.validate({
        ...input,
        contentEn: { cards_grid: [{ ...cards_grid[0], title: "Local override" }] }
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    const linkedCards = [{ ...cards_grid[0], featurePresentationId }];
    const withPresentation = {
      ...input,
      contentAr: { cards_grid: linkedCards },
      contentEn: { cards_grid: linkedCards }
    };
    await expect(service.validate(withPresentation)).resolves.toMatchObject({
      contentAr: { cards_grid: linkedCards }
    });
    expect(prisma.featureCardPresentation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [featurePresentationId] }, preset: "featuresWheelV2" }
      })
    );
    prisma.featureCardPresentation.findMany.mockResolvedValueOnce([]);
    await expect(service.validate(withPresentation)).rejects.toThrow("does not belong");
    await expect(
      service.validate({ ...withPresentation, contentEn: input.contentEn })
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it("routes custom-code drafts through strict combined validation and safe audit metadata", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_custom", key: "custom_code" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );

    const result = await service.validate({
      rendererDefinitionId: "renderer_custom",
      contentAr: { version: 1, html: "", frameTitle: "" },
      contentEn: { version: 1, html: "", frameTitle: "" },
      config: {
        version: 1,
        css: "",
        javascript: "console.log('draft')",
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      }
    });

    expect(result.config).toMatchObject({
      javascript: "console.log('draft')",
      javascriptEnabled: false
    });
    expect(result.auditMetadata).toEqual({
      customCodeFields: expect.objectContaining({
        "config.javascript": expect.objectContaining({ utf8Bytes: 20 })
      })
    });
    expect(JSON.stringify(result.auditMetadata)).not.toContain("console.log");
  });

  it("loads the renderer once and returns normalized presentation data", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "hero" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );

    const result = await service.validate({
      rendererDefinitionId: "renderer_1",
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: { presentation: { widgetKey: "hero", preset: "default" } }
    });

    expect(prisma.widgetDefinition.findUnique).toHaveBeenCalledTimes(1);
    expect(result.config).toEqual({
      presentation: expect.objectContaining({
        widgetKey: "hero",
        preset: "default",
        version: 1
      })
    });
  });

  it("rejects a presentation that targets another renderer", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "hero" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: {},
        contentEn: {},
        config: { presentation: { widgetKey: "cards_grid", preset: "showcaseSlider" } }
      })
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("validates the scheduled seasonal Home pricing window", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "pricing_teaser" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: { title: "الباقات" },
        contentEn: { title: "Plans" },
        config: {
          pricingDisplayMode: "seasonalOffer",
          offerStartsAt: "2026-12-01T00:00:00.000Z",
          offerEndsAt: "2026-11-01T00:00:00.000Z",
          presentation: { widgetKey: "pricing_teaser", preset: "default" }
        }
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "SECTION_CONFIG_VALIDATION_FAILED",
        issues: [{ code: "INVALID", path: "config.offerEndsAt" }]
      })
    });
  });

  it("accepts at most three selected Home Blog posts", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "blog_listing" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const ids = [
      "10000000-0000-4000-8000-000000000001",
      "10000000-0000-4000-8000-000000000002",
      "10000000-0000-4000-8000-000000000003"
    ];

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: { title: "المدونة" },
        contentEn: { title: "Blog" },
        config: {
          selectedBlogPostIds: ids,
          presentation: { widgetKey: "blog_listing", preset: "default" }
        }
      })
    ).resolves.toMatchObject({ config: { selectedBlogPostIds: ids } });

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: {},
        contentEn: {},
        config: {
          selectedBlogPostIds: [...ids, "10000000-0000-4000-8000-000000000004"],
          presentation: { widgetKey: "blog_listing", preset: "default" }
        }
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "SECTION_CONFIG_VALIDATION_FAILED",
        issues: [{ code: "TOO_LONG", path: "config.selectedBlogPostIds" }]
      })
    });
  });

  it("accepts two ordered Home FAQ columns without duplicate items", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "faq_accordion" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const firstColumn = Array.from({ length: 6 }, (_, index) => `faq-one-${index}`);
    const secondColumn = Array.from({ length: 6 }, (_, index) => `faq-two-${index}`);

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: { title: "الأسئلة الشائعة" },
        contentEn: { title: "FAQs" },
        config: {
          faqColumnOneIds: firstColumn,
          faqColumnTwoIds: secondColumn,
          presentation: { widgetKey: "faq_accordion", preset: "default" }
        }
      })
    ).resolves.toMatchObject({
      config: { faqColumnOneIds: firstColumn, faqColumnTwoIds: secondColumn }
    });

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: {},
        contentEn: {},
        config: {
          faqColumnOneIds: ["faq-shared"],
          faqColumnTwoIds: ["faq-shared"],
          presentation: { widgetKey: "faq_accordion", preset: "default" }
        }
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "SECTION_CONFIG_VALIDATION_FAILED",
        issues: [{ code: "INVALID", path: "config.faqColumnTwoIds.0" }]
      })
    });
  });

  it("accepts synchronized bilingual solution tabs with per-tab tones and slides", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "cards_grid" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const shared = {
      externalLinkKey: "free_trial",
      id: "solution-marketing",
      slides: [{ id: "marketing-slide-1", mediaId: "media-marketing" }],
      tone: "purple"
    };

    const result = await service.validate({
      rendererDefinitionId: "renderer_1",
      contentAr: {
        solutions: [{ ...shared, ctaLabel: "ابدأ", tabLabel: "التسويق" }]
      },
      contentEn: {
        solutions: [{ ...shared, ctaLabel: "Get started", tabLabel: "Marketing" }]
      },
      config: {
        autoplay: true,
        autoplayIntervalMs: 5_000,
        presentation: { widgetKey: "cards_grid", preset: "solutionTabs" }
      }
    });

    expect(result.config).toMatchObject({ autoplay: true, autoplayIntervalMs: 5_000 });
    expect(result.contentEn.solutions).toEqual([
      expect.objectContaining({ id: "solution-marketing", tone: "purple" })
    ]);
  });

  it("rejects solution tabs whose shared slider fields differ by language", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "cards_grid" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const tab = {
      id: "solution-marketing",
      slides: [{ id: "marketing-slide-1", mediaId: "media-marketing" }],
      tone: "purple"
    };

    await expect(
      service.validate({
        rendererDefinitionId: "renderer_1",
        contentAr: { solutions: [{ ...tab, tone: "teal" }] },
        contentEn: { solutions: [tab] },
        config: { presentation: { widgetKey: "cards_grid", preset: "solutionTabs" } }
      })
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "SECTION_CONTENT_VALIDATION_FAILED",
        issues: [{ code: "LOCALIZED_STRUCTURE_MISMATCH", path: "contentAr.solutions" }]
      })
    });
  });

  it("sanitizes managed policy rich text and normalizes policy settings", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "policy_rich_text" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const content = {
      tableOfContentsLabel: "On this page",
      pendingNotice: "Pending legal approval.",
      emptyState: "Copy is not available.",
      html: '<h2 id="authored">Scope</h2><p style="color:red">Text.</p><script>alert(1)</script>'
    };

    const result = await service.validate({
      rendererDefinitionId: "renderer_1",
      contentAr: { ...content, tableOfContentsLabel: "في هذه الصفحة" },
      contentEn: content,
      config: {
        policy: { copyStatus: "pending", showTableOfContents: true },
        presentation: { widgetKey: "policy_rich_text", preset: "policyDocument" }
      }
    });

    expect(result.contentEn.html).toBe("<h2>Scope</h2><p>Text.</p>");
    expect(result.config).toEqual({
      policy: { version: 1, copyStatus: "pending", showTableOfContents: true },
      presentation: expect.objectContaining({
        widgetKey: "policy_rich_text",
        preset: "policyDocument",
        version: 1
      })
    });
  });

  it("uses the Prisma SQL-null sentinel for an explicitly cleared config", async () => {
    const prisma = {
      widgetDefinition: {
        findUnique: vi.fn().mockResolvedValue({ id: "renderer_1", key: "rich_text" })
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );

    const result = await service.validate({
      rendererDefinitionId: "renderer_1",
      contentAr: {},
      contentEn: {},
      config: null
    });

    expect(result.config).toBe(Prisma.DbNull);
  });
});
