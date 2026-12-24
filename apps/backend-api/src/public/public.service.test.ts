import { NotFoundException } from "@nestjs/common";
import {
  customCodePublicConfigSchema,
  defaultPublicHeaderConfig,
  defaultPublicNavigationMetadata,
  defaultPublicTheme
} from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import { PublicController } from "./public.controller.js";
import { PublicService } from "./public.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { DisabledCaptchaVerifier } from "./captcha/captcha-verifier.js";
import type { CaptchaVerifier } from "./captcha/captcha-verifier.js";

function publishedPage(overrides: Record<string, unknown> = {}) {
  return {
    id: "page_home",
    parentId: null,
    purpose: "STANDARD",
    sourceTemplate: { key: "standard_page_template", nameAr: "صفحة", nameEn: "Page" },
    slugAr: "الرئيسية",
    slugEn: "home",
    status: "PUBLISHED",
    titleAr: "الرئيسية",
    titleEn: "Home",
    ...overrides
  };
}

function customCodeWidget(overrides: Record<string, unknown> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    contentAr: { version: 1, html: "<p>AR_SOURCE_MARKER</p>", frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, html: "<p>EN_SOURCE_MARKER</p>", frameTitle: "Custom content" },
    config: {
      version: 1,
      css: ".source-marker { color: red; }",
      javascript: "globalThis.SOURCE_MARKER = true;",
      javascriptEnabled: true,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    ordering: 0,
    widgetDefinition: {
      id: "definition-custom-code",
      key: "custom_code",
      nameAr: "HTML / CSS / JavaScript مخصص",
      nameEn: "Custom HTML / CSS / JavaScript"
    },
    ...overrides
  };
}

function expectNoCustomCodeSource(value: unknown, seen = new WeakSet<object>()): void {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  for (const [key, child] of Object.entries(value)) {
    expect(["html", "css", "javascript", "javascriptEnabled"]).not.toContain(key);
    expectNoCustomCodeSource(child, seen);
  }
}

function createPrismaMock(
  input: {
    blogPosts?: Array<Record<string, unknown>>;
    blogCategories?: Array<Record<string, unknown>>;
    blogTags?: Array<Record<string, unknown>>;
    featuredBlogPosts?: Array<Record<string, unknown>>;
    faqs?: Array<Record<string, unknown>>;
    branding?: Record<string, unknown> | null;
    footer?: Array<Record<string, unknown>>;
    home?: Record<string, unknown> | null;
    media?: Array<Record<string, unknown>>;
    navigation?: Array<Record<string, unknown>>;
    notFoundPage?: Record<string, unknown> | null;
    pages?: Array<Record<string, unknown>>;
    routePages?: Array<Record<string, unknown>>;
    redirect?: Record<string, unknown> | null;
    siteSettings?: Record<string, unknown> | null;
  } = {}
) {
  const filteredBlogPosts = (where?: Record<string, unknown>) => {
    let rows = input.blogPosts ?? [];
    const idFilter = where?.id as { in?: string[] } | undefined;
    if (idFilter?.in) rows = rows.filter((row) => idFilter.in?.includes(String(row.id)));
    if (typeof where?.pageId === "string") {
      rows = rows.filter((row) => row.pageId === where.pageId);
    }
    const reachability = (where?.AND as Array<Record<string, unknown>> | undefined)?.find(
      (clause) => Array.isArray(clause.OR)
    );
    if (reachability) {
      const branches = reachability.OR as Array<{ pageId?: null | { in?: string[] } }>;
      const allowsUnlinked = branches.some((branch) => branch.pageId === null);
      const reachablePageIds =
        branches.find(
          (branch): branch is { pageId: { in?: string[] } } =>
            typeof branch.pageId === "object" && branch.pageId !== null
        )?.pageId.in ?? [];
      rows = rows.filter(
        (row) =>
          (allowsUnlinked && (row.pageId === null || row.pageId === undefined)) ||
          (typeof row.pageId === "string" && reachablePageIds.includes(row.pageId))
      );
    }
    return rows;
  };

  return {
    blogCategory: { findMany: vi.fn().mockResolvedValue(input.blogCategories ?? []) },
    blogPost: {
      count: vi
        .fn()
        .mockImplementation((query?: { where?: Record<string, unknown> }) =>
          Promise.resolve(filteredBlogPosts(query?.where).length)
        ),
      findMany: vi
        .fn()
        .mockImplementation(
          (query?: {
            skip?: number;
            take?: number;
            where?: Record<string, unknown> & { isFeatured?: boolean };
          }) => {
            if (query?.where?.isFeatured) {
              const featured = input.featuredBlogPosts ?? [];
              return Promise.resolve(
                query.take === undefined ? featured : featured.slice(0, query.take)
              );
            }
            const rows = filteredBlogPosts(query?.where);
            const start = query?.skip ?? 0;
            const end = query?.take === undefined ? undefined : start + query.take;
            return Promise.resolve(rows.slice(start, end));
          }
        )
    },
    blogTag: { findMany: vi.fn().mockResolvedValue(input.blogTags ?? []) },
    brandingSettings: { findUnique: vi.fn().mockResolvedValue(input.branding ?? null) },
    externalLink: { findMany: vi.fn().mockResolvedValue([]) },
    feature: {
      findMany: vi.fn().mockResolvedValue(
        (input.pages ?? []).map((page) => ({
          id: page.id,
          pageId: page.id,
          ctaLabelAr: page.ctaLabelAr ?? null,
          ctaLabelEn: page.ctaLabelEn ?? null,
          summaryAr: "ملخص الميزة",
          summaryEn: "Feature summary",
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
        }))
      )
    },
    featureCategory: { findMany: vi.fn().mockResolvedValue([]) },
    fAQItem: { findMany: vi.fn().mockResolvedValue(input.faqs ?? []) },
    footerSection: { findMany: vi.fn().mockResolvedValue(input.footer ?? []) },
    mediaFile: { findMany: vi.fn().mockResolvedValue(input.media ?? []) },
    navigationItem: { findMany: vi.fn().mockResolvedValue(input.navigation ?? []) },
    page: {
      findFirst: vi.fn().mockImplementation(
        (query?: {
          where?: {
            parentId?: string | null;
            purpose?: string | { not?: string };
            slugAr?: string;
            slugEn?: string;
            status?: string;
          };
          select?: Record<string, unknown>;
        }) => {
          if (query?.where?.purpose === "NOT_FOUND") {
            return Promise.resolve(input.notFoundPage ?? null);
          }
          if (query?.where?.purpose === "HOME") {
            return Promise.resolve(input.home === undefined ? publishedPage() : input.home);
          }
          const matchedPage = (input.pages ?? []).find(
            (page) =>
              page.parentId === query?.where?.parentId &&
              page.status === query?.where?.status &&
              page.purpose !== "NOT_FOUND" &&
              (page.slugAr === query?.where?.slugAr || page.slugEn === query?.where?.slugEn)
          );
          if (!matchedPage) return Promise.resolve(null);
          return Promise.resolve(
            query?.select && Object.keys(query.select).length === 1 && query.select.id
              ? { id: matchedPage.id }
              : matchedPage
          );
        }
      ),
      findMany: vi.fn().mockImplementation((query?: { select?: Record<string, unknown> }) => {
        const selectKeys = Object.keys(query?.select ?? {});
        const isReachabilityMap =
          selectKeys.length === 3 &&
          selectKeys.includes("id") &&
          selectKeys.includes("parentId") &&
          selectKeys.includes("purpose");
        return Promise.resolve(
          isReachabilityMap ? (input.routePages ?? input.pages ?? []) : (input.pages ?? [])
        );
      })
    },
    publicRedirect: {
      findFirst: vi.fn().mockResolvedValue(input.redirect ?? null)
    },
    siteSettings: {
      findUnique: vi.fn().mockResolvedValue(
        input.siteSettings === undefined
          ? {
              defaultLanguage: "AR",
              singletonKey: "site"
            }
          : input.siteSettings
      )
    }
  };
}

function createService(
  prisma: ReturnType<typeof createPrismaMock>,
  popup = { resolveForPage: vi.fn().mockResolvedValue([]) },
  captchaVerifier: CaptchaVerifier = new DisabledCaptchaVerifier()
) {
  return new PublicService(
    prisma as unknown as ConstructorParameters<typeof PublicService>[0],
    { enqueueSyncJob: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[1],
    popup as unknown as ConstructorParameters<typeof PublicService>[2],
    new PublicReadCacheService(),
    captchaVerifier
  );
}

describe("PublicService page routing", () => {
  it("projects the boolean loader preference through page bootstrap without leaking settings", async () => {
    const prisma = createPrismaMock({
      siteSettings: {
        defaultLanguage: "AR",
        privateApiToken: "PRIVATE_SETTINGS_SENTINEL",
        publicPageLoaderEnabled: false,
        singletonKey: "site"
      }
    });

    const response = await createService(prisma).pageByPath("/");

    expect(response.siteSettings).toMatchObject({ publicPageLoaderEnabled: false });
    expect(response.siteSettings).not.toHaveProperty("privateApiToken");
    expect(prisma.siteSettings.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ publicPageLoaderEnabled: true })
      })
    );
  });

  it("defaults the page-bootstrap loader preference to enabled when Site Settings are missing", async () => {
    const response = await createService(createPrismaMock({ siteSettings: null })).pageByPath("/");

    expect(response.siteSettings).toEqual({ publicPageLoaderEnabled: true });
  });

  it("coalesces bootstrap reads shared by concurrent bootstrap and Page requests", async () => {
    const prisma = createPrismaMock();
    const service = createService(prisma);

    await Promise.all([service.bootstrap(), service.pageByPath("/"), service.bootstrap()]);

    expect(prisma.siteSettings.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.brandingSettings.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.externalLink.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.navigationItem.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.footerSection.findMany).toHaveBeenCalledTimes(1);
  });

  it("does not expose a dedicated loader-preference controller endpoint", () => {
    expect(Object.hasOwn(PublicController.prototype, "pageLoaderPreference")).toBe(false);
  });

  it("keeps standard widgets unchanged while projecting custom code to fresh source-free metadata", async () => {
    const standardWidget = {
      id: "widget-standard",
      contentAr: { title: "عنوان" },
      contentEn: { title: "Title" },
      config: { tone: "brand" },
      ordering: 0,
      widgetDefinition: {
        id: "definition-standard",
        key: "rich_text",
        nameAr: "نص",
        nameEn: "Text"
      }
    };
    const prisma = createPrismaMock({
      home: publishedPage({ widgets: [standardWidget, customCodeWidget()] })
    });
    const service = createService(prisma);

    const first = await service.pageByPath("/");
    const second = await service.pageByPath("/");
    const firstCustomConfig = customCodePublicConfigSchema.parse(first.page.widgets[1]?.config);
    const secondCustomConfig = customCodePublicConfigSchema.parse(second.page.widgets[1]?.config);

    expect(first.page.widgets[0]).toEqual(standardWidget);
    expect(first.page.widgets[1]).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      contentAr: { version: 1, frameTitle: "محتوى مخصص" },
      contentEn: { version: 1, frameTitle: "Custom content" },
      config: {
        version: 1,
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 },
        instanceToken: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        )
      },
      ordering: 0,
      widgetDefinition: customCodeWidget().widgetDefinition
    });
    expect(firstCustomConfig.instanceToken).not.toBe(secondCustomConfig.instanceToken);
    expectNoCustomCodeSource(first.page.widgets[1]);
    expect(JSON.stringify(first.page.widgets[1])).not.toContain("SOURCE_MARKER");
  });

  it("projects validated outer backgrounds separately from sandbox code", async () => {
    const sectionBackground = {
      version: 1,
      fill: { type: "solid", color: "#71509c" },
      decorations: []
    };
    const original = customCodeWidget();
    const prisma = createPrismaMock({
      home: publishedPage({
        widgets: [{ ...original, config: { ...original.config, sectionBackground } }]
      })
    });
    const { page } = await createService(prisma).pageByPath("/");
    expect(page.widgets[0]?.config).toMatchObject({ sectionBackground });
    expectNoCustomCodeSource(page.widgets[0]);
  });

  it("omits malformed persisted custom-code Sections from the public Page", async () => {
    const prisma = createPrismaMock({
      home: publishedPage({
        widgets: [customCodeWidget({ config: { version: 999 } })]
      })
    });

    const response = await createService(prisma).pageByPath("/");

    expect(response.page.widgets).toEqual([]);
  });

  it("returns Home only for the actual root route", async () => {
    const prisma = createPrismaMock({
      home: publishedPage({
        purpose: "HOME",
        sourceTemplate: { key: "custom_home_preset", nameAr: "الرئيسية", nameEn: "Home" }
      })
    });
    const response = await createService(prisma).pageByPath("/");

    expect(response.page.id).toBe("page_home");
    expect(response.page).toMatchObject({
      purpose: "HOME",
      template: { key: "custom_home_preset" }
    });
    expect(prisma.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { purpose: "HOME", status: "PUBLISHED" }
      })
    );
    expect(response.popup).toBeNull();
  });

  it("attaches the popup resolved from the current Page and bootstrap context", async () => {
    const prisma = createPrismaMock();
    const resolved = { id: "popup_public" };
    const popup = { resolveForPage: vi.fn().mockResolvedValue([resolved]) };

    const response = await createService(prisma, popup).pageByPath("/");

    expect(response.popup).toBe(resolved);
    expect(response).not.toHaveProperty("popups");
    expect(popup.resolveForPage).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: "page_home",
        language: "ar",
        defaultLanguage: "ar",
        routeCatalogue: expect.any(Array),
        externalLinks: expect.any(Array)
      })
    );
  });

  it("includes the ordered lineup alongside the first compatible popup for overlapping campaigns", async () => {
    const popups = [{ id: "offer" }, { id: "contact" }];
    const resolver = { resolveForPage: vi.fn().mockResolvedValue(popups) };
    const response = await createService(createPrismaMock(), resolver).pageByPath("/");
    expect(response).toMatchObject({ popup: popups[0], popups });
  });

  it("throws not found for unknown root-level routes", async () => {
    const prisma = createPrismaMock({ pages: [] });

    await expect(createService(prisma).pageByPath("/missing-page")).rejects.toBeInstanceOf(
      NotFoundException
    );
    expect(prisma.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          parentId: null,
          purpose: { not: "NOT_FOUND" },
          slugAr: "missing-page",
          status: "PUBLISHED"
        }
      })
    );
  });

  it("throws not found for unknown English-prefixed routes", async () => {
    const prisma = createPrismaMock({ pages: [] });

    await expect(createService(prisma).pageByPath("/en/missing-page")).rejects.toBeInstanceOf(
      NotFoundException
    );
  });

  it("throws not found when a child slug is missing below a valid parent", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({
          id: "features",
          slugAr: "features",
          slugEn: "features",
          titleAr: "Features",
          titleEn: "Features"
        })
      ]
    });

    await expect(
      createService(prisma).pageByPath("/features/missing-child")
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("does not expose draft or unpublished pages through public lookup", async () => {
    const prisma = createPrismaMock({ pages: [] });

    await expect(createService(prisma).pageByPath("/draft-page")).rejects.toBeInstanceOf(
      NotFoundException
    );
    expect(prisma.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          parentId: null,
          purpose: { not: "NOT_FOUND" },
          slugAr: "draft-page",
          status: "PUBLISHED"
        }
      })
    );
  });

  it("resolves every Arabic route segment directly under its exact published parent", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({ id: "features", slugAr: "المميزات", slugEn: "features" }),
        publishedPage({
          id: "reports",
          parentId: "features",
          slugAr: "التقارير",
          slugEn: "reports",
          widgets: []
        })
      ]
    });

    const response = await createService(prisma).pageByPath("/المميزات/التقارير");

    expect(response.page.id).toBe("reports");
    expect(prisma.page.findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          parentId: null,
          purpose: { not: "NOT_FOUND" },
          slugAr: "المميزات",
          status: "PUBLISHED"
        },
        select: { id: true }
      })
    );
    expect(prisma.page.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          parentId: "features",
          purpose: { not: "NOT_FOUND" },
          slugAr: "التقارير",
          status: "PUBLISHED"
        },
        select: expect.objectContaining({ widgets: expect.any(Object) })
      })
    );
    expect(
      prisma.page.findMany.mock.calls.some(([query]) =>
        Boolean((query as { select?: { widgets?: unknown } })?.select?.widgets)
      )
    ).toBe(false);
  });

  it("resolves English-prefixed routes with English slugs and stops at a missing parent", async () => {
    const prisma = createPrismaMock({
      pages: [publishedPage({ id: "features", slugAr: "المميزات", slugEn: "features" })]
    });

    await expect(
      createService(prisma).pageByPath("/en/features/missing-child")
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.page.findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ parentId: null, slugEn: "features" }),
        select: { id: true }
      })
    );
    expect(prisma.page.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ parentId: "features", slugEn: "missing-child" })
      })
    );
  });

  it("returns only route-reachable published tree rows while preserving query order", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({ id: "valid_grandchild", parentId: "valid_child" }),
        publishedPage({ id: "valid_root_two", parentId: null }),
        publishedPage({ id: "draft_parent_orphan", parentId: "draft_parent" }),
        publishedPage({ id: "valid_child", parentId: "valid_root_one" }),
        publishedPage({ id: "self_cycle", parentId: "self_cycle" }),
        publishedPage({ id: "cycle_a", parentId: "cycle_b" }),
        publishedPage({ id: "valid_root_one", parentId: null }),
        publishedPage({ id: "cycle_b", parentId: "cycle_a" }),
        publishedPage({ id: "missing_parent_orphan", parentId: "missing_parent" }),
        publishedPage({ id: "orphan_descendant", parentId: "draft_parent_orphan" }),
        publishedPage({ id: "cycle_descendant", parentId: "cycle_a" })
      ]
    });

    const response = await createService(prisma).pagesTree();

    expect(response.map((page) => page.id)).toEqual([
      "valid_grandchild",
      "valid_root_two",
      "valid_child",
      "valid_root_one"
    ]);
    expect(response).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "valid_grandchild",
          localeAvailability: { ar: true, en: true }
        })
      ])
    );
    expect(prisma.page.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { purpose: { not: "NOT_FOUND" }, status: "PUBLISHED" },
        orderBy: [{ parentId: "asc" }, { ordering: "asc" }]
      })
    );
  });

  it("projects locale route readiness from the complete ancestor chain without extra queries", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({ id: "root", parentId: null, slugAr: "الجذر", slugEn: "root" }),
        publishedPage({ id: "english_only", parentId: "root", slugAr: " ", slugEn: "child" }),
        publishedPage({ id: "arabic_only", parentId: null, slugAr: "عربي", slugEn: "" }),
        publishedPage({
          id: "blocked_ar_descendant",
          parentId: "english_only",
          slugAr: "تفاصيل",
          slugEn: "details"
        }),
        publishedPage({
          id: "home",
          parentId: null,
          purpose: "HOME",
          slugAr: "ignored-ar",
          slugEn: "ignored-en"
        }),
        publishedPage({ id: "home_child", parentId: "home", slugAr: "ابن", slugEn: "child" })
      ]
    });

    const response = await createService(prisma).pagesTree();

    expect(response).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "root", localeAvailability: { ar: true, en: true } }),
        expect.objectContaining({
          id: "english_only",
          localeAvailability: { ar: false, en: true }
        }),
        expect.objectContaining({
          id: "arabic_only",
          localeAvailability: { ar: true, en: false }
        }),
        expect.objectContaining({
          id: "blocked_ar_descendant",
          localeAvailability: { ar: false, en: true }
        }),
        expect.objectContaining({ id: "home", localeAvailability: { ar: true, en: true } }),
        expect.objectContaining({
          id: "home_child",
          localeAvailability: { ar: false, en: false }
        })
      ])
    );
    expect(prisma.page.findMany).toHaveBeenCalledTimes(1);
  });

  it("returns the CMS-managed not-found composition without exposing it as a route", async () => {
    const notFoundPage = publishedPage({
      id: "page_not_found",
      indexable: false,
      purpose: "NOT_FOUND",
      slugAr: "page-not-found",
      slugEn: "page-not-found",
      sourceTemplate: {
        key: "custom_hidden_page_preset",
        nameAr: "قالب الصفحة غير الموجودة",
        nameEn: "Page Not Found Template"
      },
      widgets: [
        {
          id: "widget_status",
          contentAr: { title: "الصفحة غير موجودة" },
          contentEn: { title: "Page not found" },
          config: { primaryCtaLink: "/" },
          ordering: 0,
          widgetDefinition: {
            id: "definition_status",
            key: "status_message",
            nameAr: "رسالة حالة",
            nameEn: "Status Message"
          }
        }
      ]
    });
    const prisma = createPrismaMock({ notFoundPage });

    const response = await createService(prisma).notFoundPage("en");

    expect(response).toMatchObject({
      language: "en",
      popup: null,
      page: {
        id: "page_not_found",
        indexable: false,
        purpose: "NOT_FOUND",
        template: { key: "custom_hidden_page_preset" },
        widgets: [{ widgetDefinition: { key: "status_message" } }]
      }
    });
    expect(prisma.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { purpose: "NOT_FOUND", status: "PUBLISHED" }
      })
    );
  });

  it("fails closed when the CMS not-found composition is unpublished or absent", async () => {
    const prisma = createPrismaMock({ notFoundPage: null });

    await expect(createService(prisma).notFoundPage("ar")).rejects.toBeInstanceOf(
      NotFoundException
    );
  });

  it("returns redirect records for active source paths", async () => {
    const redirect = { id: "redirect_1", sourcePath: "/old-path", targetPath: "/new-path" };
    const prisma = createPrismaMock({ redirect });

    await expect(createService(prisma).redirectByPath("/old-path")).resolves.toEqual({
      id: "redirect_1",
      sourcePath: "/old-path",
      targetPath: "/new-path",
      statusCode: 301,
      language: undefined
    });
  });
});

describe("PublicService FAQ projection", () => {
  it("omits incomplete published records and inactive category metadata", async () => {
    const complete = {
      id: "faq_complete",
      categoryKey: "product",
      questionAr: "سؤال",
      questionEn: "Question",
      answerAr: "<p>جواب</p>",
      answerEn: "<p>Answer</p>",
      showOnHome: true,
      ordering: 1,
      category: {
        id: "faq_category",
        key: "product",
        nameAr: "المنتج",
        nameEn: "Product",
        ordering: 0,
        isActive: false
      },
      relatedLabelAr: "المميزات",
      relatedLabelEn: "Features",
      relatedExternalLinkKey: null,
      relatedPage: {
        id: "page_features",
        titleAr: "المميزات",
        titleEn: "Features",
        slugAr: "features",
        slugEn: "features",
        status: "PUBLISHED",
        parent: null
      }
    };
    const prisma = createPrismaMock({
      faqs: [complete, { ...complete, id: "faq_empty", answerAr: "<p> </p>" }]
    });

    const response = await createService(prisma).faqs();

    expect(response).toHaveLength(1);
    expect(response[0]).toMatchObject({
      id: "faq_complete",
      category: null,
      relatedAction: { kind: "internal", labelEn: "Features" }
    });
  });
});

function publicMediaRow(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    publicUrl: `/uploads/${id}.webp`,
    mimeType: "image/webp",
    width: 800,
    height: 600,
    altTextAr: "صورة",
    altTextEn: "Image",
    metadata: null,
    deletedAt: null,
    storageProvider: "LOCAL",
    bucket: "private",
    storageKey: `private/${id}.webp`,
    fileName: `${id}.webp`,
    fileSize: 100,
    category: "IMAGE",
    uploadedById: "staff_1",
    createdById: "staff_1",
    updatedById: "staff_2",
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-02T00:00:00.000Z"),
    ...overrides
  };
}

describe("PublicService public design bootstrap", () => {
  it("resolves the current policy before returning any CAPTCHA data", async () => {
    const verifier: CaptchaVerifier = {
      enabled: true,
      publicConfig: { provider: "unavailable" },
      resolve: vi.fn().mockResolvedValue(new DisabledCaptchaVerifier()),
      verify: vi.fn()
    };
    const response = await createService(
      createPrismaMock(),
      { resolveForPage: vi.fn().mockResolvedValue([]) },
      verifier
    ).bootstrap();
    expect(verifier.resolve).toHaveBeenCalledOnce();
    expect(response).not.toHaveProperty("captcha");
  });
  it("omits CAPTCHA bootstrap bytes entirely while CAPTCHA is disabled", async () => {
    const response = await createService(createPrismaMock()).bootstrap();

    expect(response).not.toHaveProperty("captcha");
  });

  it("projects only public CAPTCHA settings and never the provider secret", async () => {
    const verifier = {
      enabled: true,
      publicConfig: {
        action: "service_request",
        provider: "turnstile",
        siteKey: "public-site-key"
      },
      secretKey: "PRIVATE_CAPTCHA_SECRET",
      verify: vi.fn()
    } as unknown as CaptchaVerifier;

    const response = await createService(
      createPrismaMock(),
      { resolveForPage: vi.fn().mockResolvedValue([]) },
      verifier
    ).bootstrap();

    expect(response.captcha).toEqual(verifier.publicConfig);
    expect(JSON.stringify(response)).not.toContain("PRIVATE_CAPTCHA_SECRET");
  });

  it("uses only reachable Contact pages for the public quote fallback", async () => {
    const orphan = publishedPage({ id: "orphan", purpose: "CONTACT", parentId: "draft" });
    const contact = publishedPage({ id: "contact", purpose: "CONTACT", slugEn: "get-in-touch" });
    const hidden = await createService(createPrismaMock({ pages: [orphan] })).bootstrap();
    expect(hidden.contactPageId).toBeNull();
    const visible = await createService(createPrismaMock({ pages: [orphan, contact] })).bootstrap();
    expect(visible.contactPageId).toBe("contact");
  });

  it("publishes only minimal route-reachable Page rows in the bootstrap catalogue", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({ id: "features", slugAr: "المميزات", slugEn: "features" }),
        publishedPage({
          id: "reports",
          parentId: "features",
          slugAr: "التقارير",
          slugEn: "reports"
        }),
        publishedPage({ id: "missing-parent", parentId: "draft-parent" }),
        publishedPage({ id: "self-cycle", parentId: "self-cycle" }),
        publishedPage({
          id: "not-found",
          purpose: "NOT_FOUND",
          slugAr: "غير-موجود",
          slugEn: "not-found",
          sourceTemplate: {
            key: "custom_hidden_page_preset",
            nameAr: "مفقود",
            nameEn: "Not found"
          }
        })
      ]
    });

    const response = await createService(prisma).bootstrap();

    expect(response.routeCatalogue).toEqual([
      { id: "features", parentId: null, slugAr: "المميزات", slugEn: "features" },
      { id: "reports", parentId: "features", slugAr: "التقارير", slugEn: "reports" }
    ]);
  });

  it("falls back from invalid persisted theme/header values with stable issue codes only", async () => {
    const prisma = createPrismaMock({
      branding: {
        brandNameEn: "Taskedin",
        themeConfig: { mode: "dark", unsafeCss: "body { display: none }" },
        headerConfig: { actions: [{ href: "javascript:alert(1)" }] }
      }
    });

    const response = await createService(prisma).bootstrap();

    expect(response.theme).toEqual(defaultPublicTheme);
    expect(response.header).toEqual(defaultPublicHeaderConfig);
    expect(response.validationIssues).toEqual([
      { section: "theme", code: "invalid_persisted_config" },
      { section: "header", code: "invalid_persisted_config" }
    ]);
    expect(JSON.stringify(response.validationIssues)).not.toMatch(
      /unsafeCss|javascript|path|received|expected/
    );
    expect(JSON.stringify(response.branding)).not.toMatch(/unsafeCss|javascript/);
  });

  it.each([
    ["AR", "/features/reports", "/en/features/reports"],
    ["EN", "/ar/features/reports", "/features/reports"]
  ])(
    "builds an ordered navigation tree and bilingual published-page URLs when default language is %s",
    async (defaultLanguage, expectedAr, expectedEn) => {
      const prisma = createPrismaMock({
        siteSettings: { singletonKey: "site", defaultLanguage },
        pages: [
          publishedPage({ id: "page_features", slugAr: "features", slugEn: "features" }),
          publishedPage({
            id: "page_reports",
            parentId: "page_features",
            slugAr: "reports",
            slugEn: "reports"
          })
        ],
        navigation: [
          {
            id: "nav_child",
            labelAr: "التقارير",
            labelEn: "Reports",
            pageId: "page_reports",
            parentId: "nav_root",
            ordering: 2,
            metadata: { version: 1, presentation: "compact", iconMediaId: "media_icon" }
          },
          {
            id: "nav_root",
            labelAr: "المميزات",
            labelEn: "Features",
            pageId: "page_features",
            parentId: null,
            ordering: 1,
            metadata: null
          }
        ]
      });

      const response = await createService(prisma).bootstrap();

      expect(response.navigation).toHaveLength(1);
      expect(response.navigation[0]).toMatchObject({
        id: "nav_root",
        pageId: "page_features",
        metadata: defaultPublicNavigationMetadata,
        urlAr: defaultLanguage === "AR" ? "/features" : "/ar/features",
        urlEn: defaultLanguage === "EN" ? "/features" : "/en/features"
      });
      expect(response.navigation[0]?.children).toEqual([
        expect.objectContaining({
          id: "nav_child",
          parentId: "nav_root",
          pageId: "page_reports",
          urlAr: expectedAr,
          urlEn: expectedEn,
          metadata: expect.objectContaining({
            presentation: "compact",
            iconMediaId: "media_icon"
          })
        })
      ]);
    }
  );

  it.each([
    ["check-square", null, "check-square"],
    ["target", "feature-media", "target"],
    ["unavailable", null, "layers"]
  ] as const)(
    "uses the linked Feature's icon in menu entries (%s)",
    async (iconKey, iconMediaId, expected) => {
      const prisma = createPrismaMock({
        pages: [
          publishedPage({
            id: "feature",
            purpose: "FEATURE_DETAIL",
            slugAr: "feature",
            slugEn: "feature",
            feature: { iconKey, iconMediaId }
          })
        ],
        navigation: [
          {
            id: "root",
            labelAr: "المميزات",
            labelEn: "Features",
            parentId: null,
            ordering: 1,
            metadata: { version: 1, presentation: "megaMenu", columns: 2 }
          },
          {
            id: "child",
            labelAr: "المهام",
            labelEn: "Tasks",
            pageId: "feature",
            parentId: "root",
            ordering: 1,
            metadata: { version: 1, presentation: "compact", iconMediaId: "old-icon" }
          }
        ]
      });
      const { navigation } = await createService(prisma).bootstrap();
      const child = navigation[0]?.children[0];
      expect(child?.featureIconKey).toBe(expected);
      expect(child?.metadata.iconMediaId).toBe(iconMediaId ?? undefined);
    }
  );

  it("preserves safe internal direct navigation data and withholds IDs and URLs for draft or missing page targets", async () => {
    const prisma = createPrismaMock({
      pages: [publishedPage({ id: "page_draft", status: "DRAFT", slugEn: "secret" })],
      navigation: [
        {
          id: "nav_custom",
          labelAr: "رابط",
          labelEn: "Custom",
          pageId: null,
          externalLinkId: "external_trial",
          url: "/managed?source=nav#cta",
          parentId: null,
          ordering: 1,
          metadata: null
        },
        {
          id: "nav_draft",
          labelAr: "مسودة",
          labelEn: "Draft",
          pageId: "page_draft",
          externalLinkId: null,
          url: null,
          parentId: null,
          ordering: 2,
          metadata: null
        },
        {
          id: "nav_missing_child",
          labelAr: "مفقود",
          labelEn: "Missing",
          pageId: "page_missing",
          externalLinkId: null,
          url: null,
          parentId: "nav_draft",
          ordering: 3,
          metadata: null
        }
      ]
    });

    const response = await createService(prisma).bootstrap();

    expect(response.navigation[0]).toMatchObject({
      externalLinkId: "external_trial",
      url: "/managed?source=nav#cta"
    });
    expect(response.navigation[1]).not.toHaveProperty("urlAr");
    expect(response.navigation[1]).not.toHaveProperty("urlEn");
    expect(response.navigation[1]?.pageId).toBeNull();
    expect(response.navigation[1]?.children[0]).toMatchObject({
      id: "nav_missing_child",
      pageId: null
    });
    expect(response.navigation[1]?.children[0]).not.toHaveProperty("urlAr");
    expect(response.navigation[1]?.children[0]).not.toHaveProperty("urlEn");
  });

  it.each(["/managed?x=1#y", "https://example.test/managed?x=1#y"])(
    "preserves the safe direct navigation URL %j",
    async (url) => {
      const prisma = createPrismaMock({
        navigation: [
          {
            id: "nav_direct",
            labelAr: "رابط",
            labelEn: "Managed",
            pageId: null,
            externalLinkId: null,
            url,
            parentId: null,
            ordering: 1,
            visibleInAr: true,
            visibleInEn: true,
            metadata: null
          }
        ]
      });

      const response = await createService(prisma).bootstrap();

      expect(response.navigation[0]?.url).toBe(url);
    }
  );

  it.each([
    "javascript:alert(1)",
    "//evil.example/managed",
    "/managed\\evil",
    "/managed/\u0000evil",
    "/%2e%2e/private",
    "/%252e%252e/private",
    "/managed/%3Fadmin=true",
    "/managed/%253Fadmin=true"
  ])("nulls the unsafe direct navigation URL %j", async (url) => {
    const prisma = createPrismaMock({
      navigation: [
        {
          id: "nav_direct",
          labelAr: "رابط",
          labelEn: "Managed",
          pageId: null,
          externalLinkId: null,
          url,
          parentId: null,
          ordering: 1,
          visibleInAr: true,
          visibleInEn: true,
          metadata: null
        }
      ]
    });

    const response = await createService(prisma).bootstrap();

    expect(response.navigation[0]?.url).toBeNull();
  });

  it("normalizes invalid navigation metadata and safely handles orphans and cycles", async () => {
    const prisma = createPrismaMock({
      navigation: [
        {
          id: "nav_orphan",
          labelAr: "يتيم",
          labelEn: "Orphan",
          pageId: null,
          externalLinkId: null,
          url: null,
          parentId: "missing",
          ordering: 1,
          visibleInAr: true,
          visibleInEn: true,
          metadata: { presentation: "unsafe", rawCss: "leak" }
        },
        {
          id: "nav_cycle_a",
          labelAr: "أ",
          labelEn: "A",
          parentId: "nav_cycle_b",
          ordering: 2,
          metadata: null
        },
        {
          id: "nav_cycle_b",
          labelAr: "ب",
          labelEn: "B",
          parentId: "nav_cycle_a",
          ordering: 3,
          metadata: null
        }
      ]
    });

    const response = await createService(prisma).bootstrap();

    expect(response.navigation).toEqual([
      {
        id: "nav_orphan",
        labelAr: "يتيم",
        labelEn: "Orphan",
        pageId: null,
        externalLinkId: null,
        url: null,
        parentId: null,
        ordering: 1,
        visibleInAr: true,
        visibleInEn: true,
        metadata: { version: 1, presentation: "default" },
        children: []
      }
    ]);
    expect(response.validationIssues).toEqual([
      { section: "navigation", code: "invalid_persisted_config" }
    ]);
    expect(JSON.stringify(response)).not.toContain("rawCss");
  });

  it("collects bootstrap references and batch-projects each usable media record once", async () => {
    const prisma = createPrismaMock({
      branding: {
        primaryLogoMediaId: "media_logo",
        companyProfileMediaId: "media_profile",
        themeConfig: defaultPublicTheme,
        headerConfig: defaultPublicHeaderConfig
      },
      footer: [
        {
          id: "footer_1",
          contentAr: { iconMediaId: "media_icon" },
          contentEn: { iconMediaId: "media_icon" },
          ordering: 1
        }
      ],
      navigation: [
        {
          id: "nav_1",
          labelAr: "الرئيسية",
          labelEn: "Home",
          parentId: null,
          ordering: 1,
          metadata: { iconMediaId: "media_icon" }
        }
      ],
      media: [
        publicMediaRow("media_logo"),
        publicMediaRow("media_profile", { publicUrl: null }),
        publicMediaRow("media_icon"),
        publicMediaRow("media_deleted", { deletedAt: new Date() })
      ]
    });

    const response = await createService(prisma).bootstrap();

    expect(response.media).toEqual([
      expect.objectContaining({ id: "media_logo" }),
      expect.objectContaining({ id: "media_icon" })
    ]);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["media_logo", "media_profile", "media_icon"] },
        deletedAt: null
      },
      select: expect.objectContaining({
        id: true,
        publicUrl: true,
        mimeType: true,
        metadata: true,
        deletedAt: true
      })
    });
  });
});

describe("PublicService public media sidecars", () => {
  it("pageByPath batches active widget content/config media with bootstrap references", async () => {
    const home = publishedPage({
      widgets: [
        {
          status: "ACTIVE",
          contentAr: { heroMediaId: "media_hero" },
          contentEn: { galleryMediaIds: ["media_gallery", "media_hero"] },
          config: { backgroundMediaId: "media_background" }
        }
      ]
    });
    const prisma = createPrismaMock({
      branding: { primaryLogoMediaId: "media_logo" },
      home,
      media: [
        publicMediaRow("media_logo"),
        publicMediaRow("media_hero"),
        publicMediaRow("media_gallery"),
        publicMediaRow("media_background")
      ]
    });

    const response = await createService(prisma).pageByPath("/");

    expect(response.media.map((item) => item.id)).toEqual([
      "media_logo",
      "media_hero",
      "media_gallery",
      "media_background"
    ]);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledTimes(1);
  });

  it("pageByPath withholds a draft parent and does not collect its sentinel media", async () => {
    const prisma = createPrismaMock({
      home: publishedPage({
        parentId: "draft_parent",
        parent: {
          id: "draft_parent",
          parentId: null,
          slugAr: "مسودة",
          slugEn: "draft",
          status: "DRAFT",
          titleAr: "مسودة",
          titleEn: "DRAFT_PAGE_PARENT_SENTINEL",
          secretMediaId: "media_draft_parent"
        },
        widgets: []
      }),
      media: [publicMediaRow("media_draft_parent")]
    });

    const response = await createService(prisma).pageByPath("/");

    expect(response.page.parent).toBeNull();
    expect(response.page.parentId).toBeNull();
    expect(JSON.stringify(response)).not.toContain("DRAFT_PAGE_PARENT_SENTINEL");
    expect(response.media).toEqual([]);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
  });

  it("pageByPath preserves a published parent without exposing its unverified grandparent ID", async () => {
    const grandparentSentinel = "draft_page_grandparent_sentinel";
    const prisma = createPrismaMock({
      home: publishedPage({
        parentId: "published_page_parent",
        parent: {
          id: "published_page_parent",
          parentId: grandparentSentinel,
          slugAr: "قسم",
          slugEn: "section",
          status: "PUBLISHED",
          titleAr: "قسم",
          titleEn: "Section"
        },
        widgets: []
      })
    });

    const response = await createService(prisma).pageByPath("/");

    expect(response.page.parentId).toBe("published_page_parent");
    expect(response.page.parent).toEqual({
      id: "published_page_parent",
      parentId: null,
      purpose: "STANDARD",
      slugAr: "قسم",
      slugEn: "section",
      titleAr: "قسم",
      titleEn: "Section"
    });
    expect(JSON.stringify(response)).not.toContain(grandparentSentinel);
  });

  it("features returns card fields with a compact Page summary and ignores Page widget media", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({
          id: "feature_1",
          ctaLabelAr: "اعرف المزيد",
          ctaLabelEn: "Learn more",
          widgets: [
            {
              contentAr: { imageMediaId: "media_feature" },
              contentEn: { imageMediaId: "media_feature" },
              config: { iconMediaId: "media_icon" }
            }
          ]
        })
      ],
      media: [publicMediaRow("media_feature"), publicMediaRow("media_icon")]
    });

    const response = await createService(prisma).features();

    expect(response.items).toHaveLength(1);
    expect(response.items[0]).toMatchObject({
      ctaLabelAr: "اعرف المزيد",
      ctaLabelEn: "Learn more"
    });
    expect(Object.keys(response.items[0]?.page ?? {}).sort()).toEqual([
      "id",
      "parent",
      "parentId",
      "purpose",
      "slugAr",
      "slugEn",
      "titleAr",
      "titleEn"
    ]);
    expect(response.media).toEqual([]);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
    expect(prisma.feature.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          page: {
            select: expect.not.objectContaining({
              children: expect.anything(),
              seoJson: expect.anything(),
              sourceTemplate: expect.anything(),
              widgets: expect.anything()
            })
          }
        })
      })
    );
  });

  it("features omit routes whose published row has a missing or draft ancestor", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({
          id: "feature_draft_parent",
          parentId: "draft_parent",
          parent: {
            id: "draft_parent",
            parentId: null,
            slugAr: "مسودة",
            slugEn: "draft",
            status: "DRAFT",
            titleAr: "مسودة",
            titleEn: "DRAFT_FEATURE_PARENT_SENTINEL",
            cardMediaId: "media_draft_parent"
          },
          widgets: [
            {
              contentAr: { imageMediaId: "media_feature" },
              contentEn: {},
              config: null
            }
          ]
        })
      ],
      media: [publicMediaRow("media_feature"), publicMediaRow("media_draft_parent")]
    });

    const response = await createService(prisma).features();

    expect(response.items).toEqual([]);
    expect(JSON.stringify(response)).not.toContain("DRAFT_FEATURE_PARENT_SENTINEL");
    expect(response.media).toEqual([]);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
  });

  it("features preserve a route with a fully published deep ancestor chain", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({
          id: "feature_published_parent",
          parentId: "published_parent",
          parent: {
            id: "published_parent",
            parentId: "published_root",
            slugAr: "features",
            slugEn: "features",
            status: "PUBLISHED",
            titleAr: "المميزات",
            titleEn: "Features"
          },
          widgets: []
        })
      ],
      routePages: [
        { id: "feature_published_parent", parentId: "published_parent" },
        { id: "published_parent", parentId: "published_root" },
        { id: "published_root", parentId: null }
      ]
    });

    const response = await createService(prisma).features();

    expect(response.items[0]?.page.parent).toEqual({
      id: "published_parent",
      parentId: null,
      purpose: "STANDARD",
      slugAr: "features",
      slugEn: "features",
      titleAr: "المميزات",
      titleEn: "Features"
    });
    expect(response.items[0]?.page.parentId).toBe("published_parent");
    expect(prisma.page.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: "PUBLISHED" },
        select: { id: true, parentId: true, purpose: true }
      })
    );
    expect(prisma.page.findMany).toHaveBeenCalledTimes(1);
  });

  it("features reuse one route map to exclude missing and cyclic ancestry before projection", async () => {
    const prisma = createPrismaMock({
      pages: [
        publishedPage({
          id: "feature_valid",
          parentId: "valid_parent",
          widgets: [{ contentAr: { imageMediaId: "media_valid" }, contentEn: {}, config: null }]
        }),
        publishedPage({
          id: "feature_missing",
          parentId: "draft_or_missing_parent",
          widgets: [{ contentAr: { imageMediaId: "media_missing" }, contentEn: {}, config: null }]
        }),
        publishedPage({
          id: "feature_self_cycle",
          parentId: "feature_self_cycle",
          widgets: [
            { contentAr: { imageMediaId: "media_self_cycle" }, contentEn: {}, config: null }
          ]
        }),
        publishedPage({
          id: "feature_cycle_a",
          parentId: "feature_cycle_b",
          widgets: [{ contentAr: { imageMediaId: "media_cycle" }, contentEn: {}, config: null }]
        })
      ],
      routePages: [
        { id: "feature_valid", parentId: "valid_parent" },
        { id: "valid_parent", parentId: "valid_root" },
        { id: "valid_root", parentId: null },
        { id: "feature_missing", parentId: "draft_or_missing_parent" },
        { id: "feature_self_cycle", parentId: "feature_self_cycle" },
        { id: "feature_cycle_a", parentId: "feature_cycle_b" },
        { id: "feature_cycle_b", parentId: "feature_cycle_a" }
      ],
      media: [
        publicMediaRow("media_valid"),
        publicMediaRow("media_missing"),
        publicMediaRow("media_self_cycle"),
        publicMediaRow("media_cycle")
      ]
    });

    const response = await createService(prisma).features();

    expect(response.items.map((item) => item.id)).toEqual(["feature_valid"]);
    expect(response.media).toEqual([]);
    expect(prisma.page.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
  });

  it("blog keeps cover IDs and public relations while projecting usable covers in one sidecar", async () => {
    const grandparentSentinel = "draft_blog_grandparent_sentinel";
    const prisma = createPrismaMock({
      blogPosts: [
        {
          id: "post_1",
          pageId: "page_post",
          ctaLabelAr: "اقرأ المقال",
          ctaLabelEn: "Read article",
          titleAr: "مقال",
          titleEn: "Post",
          coverMediaId: "media_cover",
          category: { id: "category_1", nameAr: "عمل", nameEn: "Work" },
          tags: [{ tag: { id: "tag_1", nameAr: "فرق", nameEn: "Teams" } }],
          page: publishedPage({
            id: "page_post",
            parentId: "published_blog_parent",
            parent: {
              id: "published_blog_parent",
              parentId: grandparentSentinel,
              slugAr: "المدونة",
              slugEn: "blog",
              status: "PUBLISHED",
              titleAr: "المدونة",
              titleEn: "Blog"
            }
          })
        },
        {
          id: "post_2",
          pageId: null,
          titleAr: "مقال آخر",
          titleEn: "Another post",
          coverMediaId: "media_private",
          category: null,
          tags: [],
          page: null
        }
      ],
      media: [publicMediaRow("media_cover"), publicMediaRow("media_private", { publicUrl: null })],
      routePages: [
        { id: "page_post", parentId: "published_blog_parent" },
        { id: "published_blog_parent", parentId: "published_blog_root" },
        { id: "published_blog_root", parentId: null }
      ]
    });

    const response = await createService(prisma).blog();

    expect(response.items).toEqual([
      expect.objectContaining({
        id: "post_1",
        pageId: "page_post",
        ctaLabelAr: "اقرأ المقال",
        ctaLabelEn: "Read article",
        coverMediaId: "media_cover",
        category: expect.objectContaining({ id: "category_1" }),
        tags: [expect.objectContaining({ tag: expect.objectContaining({ id: "tag_1" }) })],
        page: expect.objectContaining({ id: "page_post" })
      }),
      expect.objectContaining({ id: "post_2", coverMediaId: "media_private" })
    ]);
    expect(response.media).toEqual([expect.objectContaining({ id: "media_cover" })]);
    expect(response.items[0]?.page?.parentId).toBe("published_blog_parent");
    expect(response.items[0]?.page?.parent?.parentId).toBeNull();
    expect(JSON.stringify(response)).not.toContain(grandparentSentinel);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledTimes(1);
    expect(Object.keys(response.items[0]?.page ?? {}).sort()).toEqual([
      "id",
      "parent",
      "parentId",
      "purpose",
      "slugAr",
      "slugEn",
      "titleAr",
      "titleEn"
    ]);
    expect(response.items[0]).not.toHaveProperty("contentAr");
    expect(response.items[0]).not.toHaveProperty("seoJson");
    expect(response.items[0]).not.toHaveProperty("ogJson");
    expect(response.items[0]).not.toHaveProperty("canonicalUrlAr");
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          page: {
            select: expect.not.objectContaining({
              children: expect.anything(),
              seoJson: expect.anything(),
              sourceTemplate: expect.anything(),
              widgets: expect.anything()
            })
          }
        })
      })
    );
  });

  it("blog returns detail-only content and SEO only for an exact Page request", async () => {
    const prisma = createPrismaMock({
      blogPosts: [
        {
          id: "post_detail",
          pageId: "page_post_detail",
          titleAr: "مقال",
          titleEn: "Post",
          slugAr: "مقال",
          slugEn: "post",
          contentAr: "محتوى كامل",
          contentEn: "Full content",
          seoJson: { title: "SEO" },
          ogJson: { title: "OG" },
          canonicalUrlAr: "/blog/post",
          canonicalUrlEn: "/en/blog/post",
          indexable: true,
          category: null,
          tags: [],
          page: publishedPage({ id: "page_post_detail", widgets: [] })
        }
      ],
      routePages: [{ id: "page_post_detail", parentId: null }]
    });

    const response = await createService(prisma).blog({
      featuredLimit: 0,
      language: "en",
      page: 1,
      pageId: "page_post_detail",
      pageSize: 1
    });

    expect(response.items[0]).toMatchObject({
      contentAr: "محتوى كامل",
      contentEn: "Full content",
      seoJson: { title: "SEO" },
      ogJson: { title: "OG" },
      canonicalUrlAr: "/blog/post",
      canonicalUrlEn: "/en/blog/post",
      indexable: true
    });
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          contentAr: true,
          contentEn: true,
          seoJson: true,
          ogJson: true
        })
      })
    );
  });

  it("blog omits a post whose non-null linked page is not in the published route map", async () => {
    const prisma = createPrismaMock({
      blogPosts: [
        {
          id: "post_draft_page",
          pageId: "draft_page",
          titleAr: "مقال",
          titleEn: "Post",
          coverMediaId: "media_cover",
          category: null,
          tags: [],
          page: publishedPage({
            id: "draft_page",
            status: "DRAFT",
            titleEn: "DRAFT_BLOG_PAGE_SENTINEL",
            widgets: [
              {
                contentAr: { imageMediaId: "media_draft_widget" },
                contentEn: {},
                config: null
              }
            ]
          })
        }
      ],
      media: [publicMediaRow("media_cover"), publicMediaRow("media_draft_widget")]
    });

    const response = await createService(prisma).blog();

    expect(response.items).toEqual([]);
    expect(JSON.stringify(response)).not.toContain("DRAFT_BLOG_PAGE_SENTINEL");
    expect(JSON.stringify(response)).not.toContain("media_draft_widget");
    expect(response.media).toEqual([]);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
  });

  it("blog preserves unlinked and reachable linked posts while excluding missing and cyclic routes", async () => {
    const post = (id: string, pageId: string | null, coverMediaId: string) => ({
      id,
      pageId,
      titleAr: id,
      titleEn: id,
      coverMediaId,
      category: null,
      tags: [],
      page: pageId ? publishedPage({ id: pageId, parentId: null }) : null
    });
    const prisma = createPrismaMock({
      blogPosts: [
        post("post_valid", "page_valid", "media_valid"),
        post("post_unlinked", null, "media_unlinked"),
        post("post_missing", "page_missing", "media_missing"),
        post("post_self", "page_self", "media_self"),
        post("post_cycle", "page_cycle_a", "media_cycle")
      ],
      routePages: [
        { id: "page_valid", parentId: "valid_parent" },
        { id: "valid_parent", parentId: "valid_root" },
        { id: "valid_root", parentId: null },
        { id: "page_self", parentId: "page_self" },
        { id: "page_cycle_a", parentId: "page_cycle_b" },
        { id: "page_cycle_b", parentId: "page_cycle_a" }
      ],
      media: [
        publicMediaRow("media_valid"),
        publicMediaRow("media_unlinked"),
        publicMediaRow("media_missing"),
        publicMediaRow("media_self"),
        publicMediaRow("media_cycle")
      ]
    });

    const response = await createService(prisma).blog();

    expect(response.items.map((item) => item.id)).toEqual(["post_valid", "post_unlinked"]);
    expect(response.media.map((item) => item.id)).toEqual(["media_valid", "media_unlinked"]);
    expect(prisma.blogPost.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.blogPost.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        AND: [
          {
            OR: [{ pageId: null }, { pageId: { in: ["page_valid", "valid_parent", "valid_root"] } }]
          }
        ],
        status: "PUBLISHED"
      })
    });
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 6,
        where: expect.objectContaining({
          AND: [
            {
              OR: [
                { pageId: null },
                { pageId: { in: ["page_valid", "valid_parent", "valid_root"] } }
              ]
            }
          ]
        })
      })
    );
    expect(prisma.page.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.page.findMany).toHaveBeenCalledWith({
      where: { status: "PUBLISHED" },
      select: { id: true, parentId: true, purpose: true }
    });
  });

  it("blog applies localized filters, keeps featured items independent, and paginates reachable rows", async () => {
    const post = (id: string) => ({
      id,
      pageId: null,
      titleAr: `مقال ${id}`,
      titleEn: `Post ${id}`,
      slugAr: id,
      slugEn: id,
      category: null,
      tags: [],
      page: null
    });
    const featured = { ...post("featured"), isFeatured: true, featuredOrder: 0 };
    const prisma = createPrismaMock({
      blogCategories: [
        {
          id: "category_work",
          nameAr: "إدارة العمل",
          nameEn: "Work Management",
          slugAr: "work-management",
          slugEn: "work-management",
          ordering: 0
        }
      ],
      blogPosts: [post("one"), post("two"), post("three"), post("four"), post("five")],
      blogTags: [
        {
          id: "tag_clarity",
          nameAr: "الوضوح",
          nameEn: "Clarity",
          slugAr: "clarity",
          slugEn: "clarity",
          ordering: 0
        }
      ],
      featuredBlogPosts: [featured]
    });

    const response = await createService(prisma).blog({
      category: "work-management",
      featuredLimit: 1,
      ids: ["one", "three", "four"],
      language: "en",
      page: 2,
      pageSize: 2,
      q: "visible",
      tag: "clarity"
    });

    expect(response.items.map((item) => item.id)).toEqual(["four"]);
    expect(response.featuredItems.map((item) => item.id)).toEqual(["featured"]);
    expect(response.pagination).toEqual({ page: 2, pageSize: 2, totalItems: 3, totalPages: 2 });
    const published = { status: "PUBLISHED", OR: [{ pageId: null }, { pageId: { in: [] } }] };
    const orderBy = [{ ordering: "asc" }, { nameEn: "asc" }, { id: "asc" }];
    expect(prisma.blogCategory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy, where: { posts: { some: published } } })
    );
    expect(prisma.blogTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy,
        where: { posts: { some: { blogPost: { is: published } } } }
      })
    );
    expect(response.categories.map((category) => category.id)).toEqual(["category_work"]);
    expect(response.tags.map((tag) => tag.id)).toEqual(["tag_clarity"]);
    expect(response.query).toEqual({
      category: "work-management",
      q: "visible",
      tag: "clarity"
    });
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 3,
        where: expect.objectContaining({
          AND: [{ OR: [{ pageId: null }, { pageId: { in: [] } }] }],
          category: { is: { slugEn: "work-management" } },
          id: { in: ["one", "three", "four"] },
          status: "PUBLISHED",
          tags: { some: { tag: { slugEn: "clarity" } } }
        })
      })
    );
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 1,
        where: expect.objectContaining({
          AND: [{ OR: [{ pageId: null }, { pageId: { in: [] } }] }],
          isFeatured: true,
          status: "PUBLISHED"
        })
      })
    );
    expect(prisma.blogPost.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: { in: ["one", "three", "four"] },
        status: "PUBLISHED"
      })
    });
  });

  it("blog clamps an out-of-range Page before issuing a bounded database query", async () => {
    const post = (id: string) => ({
      id,
      pageId: null,
      titleAr: id,
      titleEn: id,
      slugAr: id,
      slugEn: id,
      category: null,
      tags: [],
      page: null
    });
    const prisma = createPrismaMock({ blogPosts: [post("one"), post("two"), post("three")] });

    const response = await createService(prisma).blog({
      featuredLimit: 0,
      language: "en",
      page: 99,
      pageSize: 2
    });

    expect(response.pagination).toEqual({ page: 2, pageSize: 2, totalItems: 3, totalPages: 2 });
    expect(response.items.map((item) => item.id)).toEqual(["three"]);
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 2, take: 2 })
    );
  });

  it("blog preserves the CMS-selected ID order within its bounded selection", async () => {
    const post = (id: string) => ({
      id,
      pageId: null,
      titleAr: id,
      titleEn: id,
      slugAr: id,
      slugEn: id,
      category: null,
      tags: [],
      page: null
    });
    const prisma = createPrismaMock({
      blogPosts: [post("third"), post("first"), post("second")]
    });

    const response = await createService(prisma).blog({
      featuredLimit: 0,
      ids: ["first", "second", "third"],
      language: "en",
      page: 1,
      pageSize: 3
    });

    expect(response.items.map((item) => item.id)).toEqual(["first", "second", "third"]);
    expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 3 })
    );
  });

  it("caps a service media query at the first 512 unique IDs", async () => {
    const mediaIds = Array.from(
      { length: 5_000 },
      (_, index) => `media_${index.toString().padStart(4, "0")}`
    );
    const prisma = createPrismaMock({
      home: publishedPage({
        id: "page_media_budget",
        widgets: [
          {
            contentAr: { galleryMediaIds: mediaIds },
            contentEn: {},
            config: null
          }
        ]
      })
    });

    await createService(prisma).pageByPath("/");

    const queryIds = prisma.mediaFile.findMany.mock.calls[0]?.[0].where.id.in;
    expect(queryIds).toHaveLength(512);
    expect(queryIds[0]).toBe("media_0000");
    expect(queryIds.at(-1)).toBe("media_0511");
  });

  it("bounds the service media IN query when duplicate candidates exhaust inspection work", async () => {
    const prisma = createPrismaMock({
      home: publishedPage({
        id: "page_inspection_budget",
        widgets: [
          {
            contentAr: {
              galleryMediaIds: Array.from({ length: 5_000 }, () => "media_duplicate"),
              lateMediaId: "media_after_budget"
            },
            contentEn: {},
            config: null
          }
        ]
      })
    });

    await createService(prisma).pageByPath("/");

    const queryIds = prisma.mediaFile.findMany.mock.calls[0]?.[0].where.id.in;
    expect(queryIds).toEqual(["media_duplicate"]);
    expect(queryIds.length).toBeLessThanOrEqual(512);
  });
});
