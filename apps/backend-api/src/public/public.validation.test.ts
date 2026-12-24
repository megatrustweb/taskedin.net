import "reflect-metadata";
import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  defaultPopupLeadFormLabels,
  publicFaqResponseSchema,
  publicOnboardingResponseSchema,
  publicPopupCampaignSchema
} from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import { PublicBlogQueryDto, PublicServiceRequestDto } from "./dto/public.dto.js";
import {
  PublicCustomCodeParamsDto,
  PublicCustomCodeQueryDto
} from "./dto/public-custom-code.dto.js";
import { PublicService } from "./public.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { DisabledCaptchaVerifier } from "./captcha/captcha-verifier.js";

describe("public popup response validation", () => {
  const media = {
    id: "popup-media",
    url: "/uploads/popup.webp",
    mimeType: "image/webp" as const,
    width: 1200,
    height: 900,
    altText: "Popup image"
  };
  const commonContent = {
    headline: "Popup",
    description: "Description",
    dismissLabel: "Don't show",
    closeLabel: "Close",
    imageAlt: "Popup image"
  };

  it("accepts the strict offer and contact discriminated shapes", () => {
    expect(
      publicPopupCampaignSchema.safeParse({
        id: "popup-offer",
        kind: "OFFER",
        publicRevision: 1,
        delayMs: 3000,
        media,
        content: { ...commonContent, benefits: [], ctaLabel: "" },
        cta: null
      }).success
    ).toBe(true);
    expect(
      publicPopupCampaignSchema.safeParse({
        id: "popup-contact",
        kind: "CONTACT_FORM",
        publicRevision: 1,
        delayMs: 3000,
        media,
        content: {
          ...commonContent,
          formLabels: defaultPopupLeadFormLabels("en")
        },
        cta: null
      }).success
    ).toBe(true);
  });

  it.each(["nameAr", "targetMode", "status", "priority", "config", "storageKey", "ordering"])(
    "rejects internal popup field %s",
    (field) => {
      expect(
        publicPopupCampaignSchema.safeParse({
          id: "popup-offer",
          kind: "OFFER",
          publicRevision: 1,
          delayMs: 3000,
          media,
          content: { ...commonContent, benefits: [], ctaLabel: "" },
          cta: null,
          [field]: "private"
        }).success
      ).toBe(false);
    }
  );
});

describe("PublicServiceRequestDto", () => {
  it("requires service request identity and message fields", async () => {
    const dto = new PublicServiceRequestDto();
    dto.fullName = "A";
    dto.email = "not-an-email";
    dto.message = "Short";

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(["country", "fullName", "email", "message", "requestTypeId"])
    );
  });

  it("accepts a complete service request with an ISO country and active-type identifier", async () => {
    const dto = plainToInstance(PublicServiceRequestDto, {
      country: "EG",
      email: "team@example.test",
      fullName: "Taskedin Team",
      message: "Please help us evaluate Taskedin for our operations team.",
      requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
    });

    expect(await validate(dto)).toEqual([]);
  });

  it("rejects inactive request types before persisting a service request", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ now: new Date() }]),
      intakeRepeat: { findUnique: vi.fn().mockResolvedValue(null) },
      requestType: { findFirst: vi.fn().mockResolvedValue(null) },
      formSubmission: { create: vi.fn() },
      odooSyncLog: { create: vi.fn() }
    };
    const transaction = vi.fn((work: (client: typeof tx) => unknown) => work(tx));
    const service = new PublicService(
      {
        $transaction: transaction
      } as unknown as ConstructorParameters<typeof PublicService>[0],
      { enqueueSyncJob: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[1],
      { resolveForPage: vi.fn().mockResolvedValue([]) } as unknown as ConstructorParameters<
        typeof PublicService
      >[2],
      new PublicReadCacheService(),
      new DisabledCaptchaVerifier()
    );

    await expect(
      service.createServiceRequest({
        country: "EG",
        email: "team@example.test",
        fullName: "Taskedin Team",
        message: "Please help us evaluate Taskedin for our operations team.",
        requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
      })
    ).rejects.toThrow(/active request type/i);
    expect(tx.requestType.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "550e8400-e29b-41d4-a716-446655440000",
          isActive: true,
          key: { not: "pricing_quote" }
        }
      })
    );
    expect(tx.formSubmission.create).not.toHaveBeenCalled();
    expect(tx.odooSyncLog.create).not.toHaveBeenCalled();
  });
});

describe("PublicBlogQueryDto", () => {
  it("transforms and validates bounded Blog query parameters", async () => {
    const dto = plainToInstance(PublicBlogQueryDto, {
      featuredLimit: "3",
      ids: "10000000-0000-4000-8000-000000000001,10000000-0000-4000-8000-000000000002",
      language: "ar",
      page: "2",
      pageSize: "6"
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto).toMatchObject({
      featuredLimit: 3,
      ids: ["10000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000002"],
      language: "ar",
      page: 2,
      pageSize: 6
    });
  });

  it("rejects unsupported language and unbounded page values", async () => {
    const dto = plainToInstance(PublicBlogQueryDto, {
      featuredLimit: "9",
      ids: "invalid,10000000-0000-4000-8000-000000000001,10000000-0000-4000-8000-000000000002,10000000-0000-4000-8000-000000000003",
      language: "fr",
      page: "0",
      pageSize: "50"
    });
    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["featuredLimit", "ids", "language", "page", "pageSize"])
    );
  });
});

describe("public custom-code DTOs", () => {
  it("accepts only a UUID v4 Section ID and explicit Arabic or English language", async () => {
    const params = plainToInstance(PublicCustomCodeParamsDto, {
      pageWidgetId: "11111111-1111-4111-8111-111111111111"
    });
    const query = plainToInstance(PublicCustomCodeQueryDto, { language: "ar" });

    expect(await validate(params)).toEqual([]);
    expect(await validate(query)).toEqual([]);
  });

  it("rejects malformed IDs, missing language, unsupported language, and extra values", async () => {
    const params = plainToInstance(PublicCustomCodeParamsDto, {
      pageWidgetId: "not-a-uuid"
    });
    const missing = plainToInstance(PublicCustomCodeQueryDto, {});
    const unsupported = plainToInstance(PublicCustomCodeQueryDto, { language: "fr" });

    expect((await validate(params)).map((error) => error.property)).toContain("pageWidgetId");
    expect((await validate(missing)).map((error) => error.property)).toContain("language");
    expect((await validate(unsupported)).map((error) => error.property)).toContain("language");
  });
});

const forbiddenPublicMediaFields = new Set([
  "storageProvider",
  "bucket",
  "storageKey",
  "fileName",
  "fileSize",
  "uploadedById",
  "createdById",
  "updatedById",
  "deletedAt"
]);

function expectNoForbiddenMediaFields(value: unknown, seen = new WeakSet<object>()): void {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);

  for (const [key, child] of Object.entries(value)) {
    expect(forbiddenPublicMediaFields.has(key), `forbidden public field: ${key}`).toBe(false);
    expectNoForbiddenMediaFields(child, seen);
  }
}

function unsafeMediaRow(id: string) {
  return {
    id,
    publicUrl: `/uploads/${id}.webp`,
    mimeType: "image/webp",
    width: 1200,
    height: 800,
    altTextAr: "صورة",
    altTextEn: "Image",
    metadata: {
      focalPoint: { x: 0.5, y: 0.5 },
      variants: [],
      privateNote: "DO_NOT_EXPOSE_MEDIA_METADATA"
    },
    storageProvider: "LOCAL",
    bucket: "DO_NOT_EXPOSE_BUCKET",
    storageKey: "DO_NOT_EXPOSE_STORAGE_KEY",
    fileName: "private.webp",
    fileSize: 100,
    category: "IMAGE",
    uploadedById: "DO_NOT_EXPOSE_UPLOADER",
    createdById: "DO_NOT_EXPOSE_CREATOR",
    updatedById: "DO_NOT_EXPOSE_UPDATER",
    deletedAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-02T00:00:00.000Z")
  };
}

function validationPrismaMock() {
  const page = {
    id: "page_home",
    titleAr: "الرئيسية",
    titleEn: "Home",
    slugAr: "home",
    slugEn: "home",
    parentId: null,
    status: "PUBLISHED",
    widgets: [
      {
        contentAr: { heroMediaId: "media_public" },
        contentEn: { heroMediaId: "media_public" },
        config: { iconMediaId: "media_public" }
      }
    ]
  };
  return {
    blogCategory: { findMany: vi.fn().mockResolvedValue([]) },
    blogPost: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([
        {
          id: "post_1",
          titleAr: "مقال",
          titleEn: "Post",
          coverMediaId: "media_public",
          category: null,
          tags: [],
          page
        }
      ])
    },
    blogTag: { findMany: vi.fn().mockResolvedValue([]) },
    brandingSettings: {
      findUnique: vi.fn().mockResolvedValue({
        primaryLogoMediaId: "media_public",
        themeConfig: defaultPublicTheme,
        headerConfig: defaultPublicHeaderConfig
      })
    },
    externalLink: { findMany: vi.fn().mockResolvedValue([]) },
    feature: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "feature_1",
          pageId: page.id,
          summaryAr: "ملخص",
          summaryEn: "Summary",
          iconKey: "layers",
          showOnIndex: true,
          category: {
            id: "feature_category",
            nameAr: "إدارة المهام",
            nameEn: "Task Management",
            slugAr: "task-management",
            slugEn: "task-management",
            ordering: 0
          },
          page
        }
      ])
    },
    featureCategory: { findMany: vi.fn().mockResolvedValue([]) },
    footerSection: { findMany: vi.fn().mockResolvedValue([]) },
    mediaFile: { findMany: vi.fn().mockResolvedValue([unsafeMediaRow("media_public")]) },
    navigationItem: { findMany: vi.fn().mockResolvedValue([]) },
    page: {
      findFirst: vi.fn().mockResolvedValue(page),
      findMany: vi.fn().mockResolvedValue([page])
    },
    siteSettings: {
      findUnique: vi.fn().mockResolvedValue({ singletonKey: "site", defaultLanguage: "AR" })
    }
  };
}

function validationService() {
  const prisma = validationPrismaMock();
  return new PublicService(
    prisma as unknown as ConstructorParameters<typeof PublicService>[0],
    { enqueueSyncJob: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[1],
    { resolveForPage: vi.fn().mockResolvedValue([]) } as unknown as ConstructorParameters<
      typeof PublicService
    >[2],
    new PublicReadCacheService(),
    new DisabledCaptchaVerifier()
  );
}

describe("public response validation boundary", () => {
  it.each([
    [
      "bootstrap",
      (service: PublicService) => service.bootstrap(),
      (response: Record<string, unknown>) => response.media,
      true
    ],
    [
      "page-by-path",
      (service: PublicService) => service.pageByPath("/"),
      (response: Record<string, unknown>) => response.media,
      true
    ],
    [
      "features",
      (service: PublicService) => service.features(),
      (response: Record<string, unknown>) => response.media,
      false
    ],
    [
      "blog",
      (service: PublicService) => service.blog(),
      (response: Record<string, unknown>) => response.media,
      true
    ]
  ])(
    "recursively excludes storage/internal media data from %s",
    async (_name, request, mediaFrom, expectsMedia) => {
      const response = await request(validationService());
      const serialized = JSON.stringify(response);

      expect(mediaFrom(response as unknown as Record<string, unknown>)).toEqual(
        expectsMedia
          ? [
              {
                id: "media_public",
                url: "/uploads/media_public.webp",
                mimeType: "image/webp",
                width: 1200,
                height: 800,
                altTextAr: "صورة",
                altTextEn: "Image",
                focalPoint: { x: 0.5, y: 0.5 },
                variants: []
              }
            ]
          : []
      );
      expectNoForbiddenMediaFields(response);
      expect(serialized).not.toMatch(
        /DO_NOT_EXPOSE_(?:MEDIA_METADATA|BUCKET|STORAGE_KEY|UPLOADER|CREATOR|UPDATER)/
      );
    }
  );
});

const forbiddenPublicResponseFields = new Set([
  "singletonKey",
  "adminUrl",
  "apiUrl",
  "maintenanceMode",
  "settingsJson",
  "status",
  "active",
  "isActive",
  "type",
  "templateId",
  "categoryId",
  "createdById",
  "updatedById",
  "createdAt",
  "scheduledAt"
]);

function expectNoForbiddenPublicFields(value: unknown, seen = new WeakSet<object>()): void {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);

  for (const [key, child] of Object.entries(value)) {
    expect(forbiddenPublicResponseFields.has(key), `forbidden public field: ${key}`).toBe(false);
    expectNoForbiddenPublicFields(child, seen);
  }
}

function expectNoCustomCodeSourceFields(value: unknown, seen = new WeakSet<object>()): void {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);

  for (const [key, child] of Object.entries(value)) {
    expect(
      ["html", "css", "javascript", "javascriptEnabled"],
      `custom-code source field leaked: ${key}`
    ).not.toContain(key);
    expectNoCustomCodeSourceFields(child, seen);
  }
}

const auditSentinel = {
  singletonKey: "DO_NOT_EXPOSE_SINGLETON",
  adminUrl: "https://admin.private.test",
  apiUrl: "https://api.private.test",
  maintenanceMode: true,
  settingsJson: { private: true },
  status: "PUBLISHED",
  active: true,
  isActive: true,
  type: "PRIVATE_TYPE",
  templateId: "INTERNAL_TEMPLATE_ID",
  categoryId: "INTERNAL_CATEGORY_ID",
  createdById: "DO_NOT_EXPOSE_CREATOR",
  updatedById: "DO_NOT_EXPOSE_UPDATER",
  createdAt: new Date("2026-07-31T00:00:00.000Z"),
  scheduledAt: new Date("2026-08-03T00:00:00.000Z")
};

function projectionPrismaMock(unsafeUrls = false) {
  const updatedAt = new Date("2026-08-02T00:00:00.000Z");
  const template = {
    id: "INTERNAL_TEMPLATE_ID",
    key: "custom_home_preset",
    nameAr: "صفحة",
    nameEn: "Page",
    description: "DO_NOT_EXPOSE_TEMPLATE_DESCRIPTION",
    isSystem: true,
    createdAt: auditSentinel.createdAt,
    updatedAt
  };
  const widget = {
    id: "widget_1",
    contentAr: { version: 1, html: "<p>AR_SECRET_SOURCE</p>", frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, html: "<p>EN_SECRET_SOURCE</p>", frameTitle: "Custom content" },
    config: {
      version: 1,
      css: ".secret-source { color: red; }",
      javascript: "globalThis.SECRET_SOURCE = true;",
      javascriptEnabled: true,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    ordering: 1,
    status: "ACTIVE",
    widgetDefinition: {
      id: "definition_1",
      key: "custom_code",
      nameAr: "مخصص",
      nameEn: "Custom code",
      schema: { private: true },
      status: "ACTIVE",
      createdAt: auditSentinel.createdAt
    },
    createdById: auditSentinel.createdById,
    createdAt: auditSentinel.createdAt
  };
  const page = {
    ...auditSentinel,
    id: "page_home",
    purpose: "HOME",
    titleAr: "الرئيسية",
    titleEn: "Home",
    slugAr: "الرئيسية",
    slugEn: "home",
    parentId: null,
    seoJson: { title: "Home" },
    ogJson: { title: "Home" },
    canonicalUrlAr: unsafeUrls ? "/%252e%252e/private" : "/?lang=ar#top",
    canonicalUrlEn: unsafeUrls ? "javascript:alert(1)" : "https://www.example.test/#top",
    indexable: true,
    ordering: 0,
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt,
    sourceTemplate: {
      ...template,
      nameAr: "الرئيسية",
      nameEn: "Home"
    },
    parent: null,
    children: [],
    widgets: [widget]
  };
  const feature = {
    ...page,
    id: "feature_1",
    purpose: "FEATURE_DETAIL",
    sourceTemplate: { ...template, key: "custom_feature_preset" }
  };
  const featureRecord = {
    ...auditSentinel,
    id: "feature_metadata_1",
    pageId: feature.id,
    summaryAr: "ملخص الميزة",
    summaryEn: "Feature summary",
    ctaLabelAr: "اعرف المزيد",
    ctaLabelEn: "Learn more",
    iconKey: "layers",
    showOnIndex: true,
    category: {
      id: "feature_category_1",
      nameAr: "إدارة المهام",
      nameEn: "Task Management",
      slugAr: "task-management",
      slugEn: "task-management",
      ordering: 0
    },
    page: feature
  };
  const routePages = [
    {
      id: "page_home",
      parentId: null,
      slugAr: "الرئيسية",
      slugEn: "home",
      status: "PUBLISHED",
      template
    },
    {
      id: "feature_1",
      parentId: null,
      slugAr: "ميزة",
      slugEn: "feature",
      status: "PUBLISHED",
      sourceTemplate: feature.sourceTemplate
    }
  ];

  return {
    blogCategory: { findMany: vi.fn().mockResolvedValue([]) },
    blogPost: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "post_1",
          pageId: "page_home",
          titleAr: "مقال",
          titleEn: "Post",
          slugAr: "مقال",
          slugEn: "post",
          excerptAr: "ملخص",
          excerptEn: "Summary",
          contentAr: "محتوى",
          contentEn: "Content",
          coverMediaId: null,
          publishedAt: new Date("2026-08-01T00:00:00.000Z"),
          seoJson: { title: "Post" },
          ogJson: { title: "Post" },
          canonicalUrlAr: unsafeUrls ? "/%2e%2e/private" : "/blog/post?lang=ar#top",
          canonicalUrlEn: unsafeUrls
            ? "data:text/html,unsafe"
            : "https://www.example.test/blog/post",
          indexable: true,
          updatedAt,
          category: {
            id: "category_1",
            nameAr: "عمل",
            nameEn: "Work",
            slugAr: "عمل",
            slugEn: "work",
            createdAt: auditSentinel.createdAt
          },
          tags: [
            {
              createdAt: auditSentinel.createdAt,
              tag: {
                id: "tag_1",
                nameAr: "فرق",
                nameEn: "Teams",
                slugAr: "فرق",
                slugEn: "teams",
                createdAt: auditSentinel.createdAt
              }
            }
          ],
          page
        }
      ])
    },
    blogTag: { findMany: vi.fn().mockResolvedValue([]) },
    brandingSettings: {
      findUnique: vi.fn().mockResolvedValue({
        ...auditSentinel,
        id: "INTERNAL_BRANDING_ID",
        brandNameAr: "تاسكد إن",
        brandNameEn: "Taskedin",
        brandShortDescriptionAr: "وصف",
        brandShortDescriptionEn: "Description",
        primaryLogoMediaId: null,
        secondaryLogoMediaId: null,
        lightLogoMediaId: null,
        darkLogoMediaId: null,
        faviconMediaId: null,
        appIconMediaId: null,
        primaryColor: "#001122",
        secondaryColor: "#223344",
        accentColor: "#445566",
        backgroundColor: "#ffffff",
        textColor: "#111111",
        fontFamily: "Inter",
        buttonRadius: "8px",
        uiRadiusToken: "medium",
        defaultOgImageMediaId: null,
        defaultSeoDescription: "SEO",
        contactDisplayValues: { email: "hello@example.test" },
        footerDescriptionAr: "تذييل",
        footerDescriptionEn: "Footer",
        companyProfileMediaId: null,
        brandAssetAltTextAr: "شعار",
        brandAssetAltTextEn: "Logo",
        themeConfig: defaultPublicTheme,
        headerConfig: defaultPublicHeaderConfig
      })
    },
    externalLink: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "external_valid",
          key: "trial",
          labelAr: "تجربة",
          labelEn: "Trial",
          url: unsafeUrls ? "javascript:alert(1)" : "https://trial.example.test/start?q=1#cta",
          openInNewTab: true,
          visibleInAr: true,
          visibleInEn: true,
          ordering: 1
        }
      ])
    },
    feature: { findMany: vi.fn().mockResolvedValue([featureRecord]) },
    featureCategory: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "feature_category_1",
          nameAr: "إدارة المهام",
          nameEn: "Task Management",
          slugAr: "task-management",
          slugEn: "task-management",
          ordering: 0
        }
      ])
    },
    fAQItem: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "faq_1",
          categoryKey: "general",
          questionAr: "سؤال",
          questionEn: "Question",
          answerAr: "جواب",
          answerEn: "Answer",
          showOnHome: true,
          ordering: 1,
          category: {
            id: "faq_category_1",
            key: "general",
            nameAr: "عام",
            nameEn: "General",
            ordering: 0,
            isActive: true
          },
          relatedLabelAr: "المميزات",
          relatedLabelEn: "Features",
          relatedExternalLinkKey: null,
          relatedPage: {
            id: "page_1",
            titleAr: "الرئيسية",
            titleEn: "Home",
            slugAr: "الرئيسية",
            slugEn: "home",
            status: "PUBLISHED",
            parent: null
          },
          updatedAt
        }
      ])
    },
    footerSection: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "footer_1",
          titleAr: "روابط",
          titleEn: "Links",
          contentAr: { text: "مرحبا" },
          contentEn: { text: "Hello" },
          ordering: 1,
          visibleInAr: true,
          visibleInEn: true
        }
      ])
    },
    mediaFile: { findMany: vi.fn().mockResolvedValue([]) },
    navigationItem: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "nav_1",
          labelAr: "مستندات",
          labelEn: "Docs",
          pageId: null,
          externalLinkId: null,
          url: unsafeUrls ? "/%255c%255cevil.example" : "/docs?tab=api#intro",
          parentId: null,
          ordering: 1,
          visibleInAr: true,
          visibleInEn: true,
          metadata: null
        }
      ])
    },
    onboardingVideo: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "video_1",
          titleAr: "ابدأ",
          titleEn: "Start",
          descriptionAr: "وصف",
          descriptionEn: "Description",
          ctaLabelAr: "شاهد الدرس",
          ctaLabelEn: "Watch tutorial",
          videoSourceUrl: unsafeUrls
            ? "//video.example.test/watch"
            : "https://video.example.test/watch?q=1#intro",
          uploadedMediaId: "uploaded_media_1",
          thumbnailMediaId: "thumbnail_media_1",
          durationSeconds: null,
          isFeatured: true,
          ordering: 1,
          category: {
            id: "onboarding_category_1",
            key: "getting-started",
            nameAr: "البدء",
            nameEn: "Getting Started",
            ordering: 0,
            isActive: true
          },
          seoJson: { private: true },
          ogJson: { private: true },
          updatedAt
        }
      ])
    },
    onboardingCategory: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "onboarding_category_1",
          key: "getting-started",
          nameAr: "البدء",
          nameEn: "Getting Started",
          ordering: 0
        }
      ])
    },
    page: {
      findFirst: vi.fn().mockResolvedValue(page),
      findMany: vi
        .fn()
        .mockImplementation(
          (query?: { where?: { purpose?: string }; select?: Record<string, unknown> }) => {
            if (query?.where?.purpose === "FEATURE_DETAIL") {
              return Promise.resolve([feature]);
            }
            const selectKeys = Object.keys(query?.select ?? {});
            if (
              selectKeys.length === 3 &&
              selectKeys.includes("id") &&
              selectKeys.includes("parentId") &&
              selectKeys.includes("purpose")
            ) {
              return Promise.resolve(
                routePages.map(({ id, parentId }) => ({ id, parentId, purpose: "STANDARD" }))
              );
            }
            if (query?.select?.titleAr) return Promise.resolve([page]);
            return Promise.resolve(routePages);
          }
        )
    },
    pricingComparisonRow: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "comparison_1",
          labelAr: "مقارنة",
          labelEn: "Comparison",
          values: {
            version: 1,
            group: { key: "core", labelAr: "أساسي", labelEn: "Core", ordering: 0 },
            cells: { basic: { kind: "included" } }
          },
          ordering: 1,
          updatedAt
        }
      ])
    },
    pricingModule: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "module_1",
          nameAr: "مهام",
          nameEn: "Tasks",
          iconMediaId: null,
          tooltipAr: "تلميح",
          tooltipEn: "Tooltip",
          ordering: 1,
          updatedAt
        }
      ])
    },
    pricingPlan: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "plan_1",
          key: "basic",
          nameAr: "أساسي",
          nameEn: "Basic",
          descriptionAr: "وصف",
          descriptionEn: "Description",
          pricingType: "FIXED",
          monthlyPrice: 10,
          yearlyPrice: 100,
          monthlyPriceBeforeDiscount: 20,
          yearlyPriceBeforeDiscount: 200,
          currency: "USD",
          isMostPopular: true,
          ordering: 1,
          ctaLabelAr: "ابدأ",
          ctaLabelEn: "Start",
          ctaExternalLinkKey: "trial",
          featuresJson: {
            version: 1,
            features: [{ ar: "ميزة", en: "Feature" }],
            limits: []
          },
          modules: [
            {
              pricingModule: {
                id: "module_1",
                nameAr: "مهام",
                nameEn: "Tasks",
                iconMediaId: null,
                tooltipAr: "تلميح",
                tooltipEn: "Tooltip",
                ordering: 1
              }
            }
          ],
          updatedAt
        }
      ])
    },
    publicRedirect: {
      findFirst: vi.fn().mockResolvedValue({
        ...auditSentinel,
        id: "redirect_1",
        sourcePath: "/old",
        targetPath: unsafeUrls ? "https://evil.example.test" : "/new?from=old#top",
        statusCode: 301,
        language: null,
        updatedAt
      })
    },
    requestType: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...auditSentinel,
          id: "request_1",
          key: "sales",
          labelAr: "مبيعات",
          labelEn: "Sales",
          ordering: 1,
          updatedAt
        }
      ])
    },
    siteSettings: {
      findUnique: vi.fn().mockResolvedValue({
        ...auditSentinel,
        id: "INTERNAL_SITE_SETTINGS_ID",
        defaultLanguage: "AR",
        siteUrl: unsafeUrls ? "javascript:alert(1)" : "https://www.example.test/?from=cms#top",
        robotsTxt: "User-agent: *",
        sitemapEnabled: true,
        ga4MeasurementId: "G-TEST",
        gtmContainerId: "GTM-TEST",
        updatedAt
      })
    }
  };
}

function projectionService(prisma = projectionPrismaMock()) {
  return new PublicService(
    prisma as unknown as ConstructorParameters<typeof PublicService>[0],
    { enqueueSyncJob: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[1],
    { resolveForPage: vi.fn().mockResolvedValue([]) } as unknown as ConstructorParameters<
      typeof PublicService
    >[2],
    new PublicReadCacheService(),
    new DisabledCaptchaVerifier()
  );
}

describe("explicit public response projections", () => {
  it("recursively excludes private, status, audit, singleton, and internal relation fields from every GET", async () => {
    const service = projectionService();
    const responses = {
      bootstrap: await service.bootstrap(),
      page: await service.pageByPath("/"),
      pagesTree: await service.pagesTree(),
      features: await service.features(),
      blog: await service.blog(),
      faqs: await service.faqs(),
      onboarding: await service.onboarding(),
      pricing: await service.pricing(),
      requestTypes: await service.requestTypes(),
      redirect: await service.redirectByPath("/old")
    };

    expectNoForbiddenPublicFields(responses);
    expectNoCustomCodeSourceFields(responses);
    expect(Object.keys(responses.bootstrap.siteSettings ?? {}).sort()).toEqual([
      "analyticsMode",
      "defaultLanguage",
      "ga4MeasurementId",
      "gtmContainerId",
      "publicPageLoaderEnabled",
      "robotsTxt",
      "seo",
      "siteUrl",
      "sitemapEnabled",
      "visitorNotice"
    ]);
    expect(responses.bootstrap.siteSettings).toMatchObject({
      analyticsMode: "auto",
      seo: { titlePatternAr: "", titlePatternEn: "", descriptionAr: "", descriptionEn: "" },
      visitorNotice: "maintenance"
    });
    expect(Object.keys(responses.page.page.template ?? {}).sort()).toEqual([
      "key",
      "nameAr",
      "nameEn"
    ]);
    expect(Object.keys(responses.page.page.widgets?.[0]?.widgetDefinition ?? {}).sort()).toEqual([
      "id",
      "key",
      "nameAr",
      "nameEn"
    ]);
    expect(Object.keys(responses.pagesTree[0]?.template ?? {}).sort()).toEqual([
      "key",
      "nameAr",
      "nameEn"
    ]);
    expect(Object.keys(responses.features.items[0]?.page ?? {}).sort()).toEqual([
      "id",
      "parent",
      "parentId",
      "purpose",
      "slugAr",
      "slugEn",
      "titleAr",
      "titleEn"
    ]);
    expect(Object.keys(responses.blog.items[0]?.page ?? {}).sort()).toEqual([
      "id",
      "parent",
      "parentId",
      "purpose",
      "slugAr",
      "slugEn",
      "titleAr",
      "titleEn"
    ]);
    expect(responses.blog.items[0]).not.toHaveProperty("contentAr");
    expect(responses.blog.items[0]).not.toHaveProperty("seoJson");
    expect(responses.blog.items[0]).not.toHaveProperty("canonicalUrlAr");
    expect(Object.keys(responses.faqs[0] ?? {}).sort()).toEqual([
      "answerAr",
      "answerEn",
      "category",
      "categoryKey",
      "id",
      "ordering",
      "questionAr",
      "questionEn",
      "relatedAction",
      "showOnHome"
    ]);
    expect(publicFaqResponseSchema.safeParse(responses.faqs).success).toBe(true);
    expect(Object.keys(responses.onboarding).sort()).toEqual(["categories", "items", "media"]);
    expect(publicOnboardingResponseSchema.safeParse(responses.onboarding).success).toBe(true);
    expect(Object.keys(responses.onboarding.items[0] ?? {}).sort()).toEqual([
      "category",
      "ctaLabelAr",
      "ctaLabelEn",
      "descriptionAr",
      "descriptionEn",
      "durationSeconds",
      "id",
      "isFeatured",
      "ordering",
      "thumbnailMediaId",
      "titleAr",
      "titleEn",
      "uploadedMediaId",
      "videoSourceUrl"
    ]);
    expect(Object.keys(responses.pricing.plans[0] ?? {}).sort()).toEqual([
      "ctaExternalLinkKey",
      "ctaLabelAr",
      "ctaLabelEn",
      "currency",
      "descriptionAr",
      "descriptionEn",
      "details",
      "id",
      "isMostPopular",
      "key",
      "modules",
      "monthlyPrice",
      "monthlyPriceBeforeDiscount",
      "nameAr",
      "nameEn",
      "ordering",
      "pricingType",
      "quoteButtonAr",
      "quoteButtonEn",
      "quoteDescriptionAr",
      "quoteDescriptionEn",
      "quoteTitleAr",
      "quoteTitleEn",
      "showTrialButton",
      "yearlyPrice",
      "yearlyPriceBeforeDiscount"
    ]);
    expect(Object.keys(responses.pricing.modules[0] ?? {}).sort()).toEqual([
      "iconMediaId",
      "id",
      "nameAr",
      "nameEn",
      "ordering",
      "tooltipAr",
      "tooltipEn"
    ]);
    expect(Object.keys(responses.pricing.comparisonRows[0] ?? {}).sort()).toEqual([
      "id",
      "labelAr",
      "labelEn",
      "ordering",
      "values"
    ]);
    expect(responses.pricing.media).toEqual([]);
    expect(Object.keys(responses.requestTypes[0] ?? {}).sort()).toEqual([
      "id",
      "key",
      "labelAr",
      "labelEn"
    ]);
    expect(Object.keys(responses.redirect).sort()).toEqual([
      "id",
      "language",
      "sourcePath",
      "statusCode",
      "targetPath"
    ]);
    expect(JSON.stringify(responses)).not.toMatch(/DO_NOT_EXPOSE|INTERNAL_/);
    expect(JSON.stringify(responses)).not.toMatch(/AR_SECRET_SOURCE|EN_SECRET_SOURCE/);
  });

  it("fails closed for unsafe persisted URLs at every public read projection", async () => {
    const prisma = projectionPrismaMock(true);
    const service = projectionService(prisma);

    const bootstrap = await service.bootstrap();
    const page = await service.pageByPath("/");
    const blog = await service.blog();
    const onboarding = await service.onboarding();

    expect(bootstrap.siteSettings?.siteUrl).toBeNull();
    expect(bootstrap.externalLinks[0]?.url).toBeNull();
    expect(bootstrap.navigation[0]?.url).toBeNull();
    expect(page.page.canonicalUrlAr).toBeNull();
    expect(page.page.canonicalUrlEn).toBeNull();
    expect(blog.items[0]?.canonicalUrlAr).toBeUndefined();
    expect(blog.items[0]?.canonicalUrlEn).toBeUndefined();
    expect(onboarding.items[0]?.videoSourceUrl).toBeNull();
    await expect(service.redirectByPath("/old")).rejects.toBeInstanceOf(Error);
  });
});
