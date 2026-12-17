import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getApiBaseUrl,
  getPublicBlogPosts,
  getPublicCollections,
  getPublicFeatures,
  getPublicFaqs,
  getPublicNotFoundPage,
  getPublicPageByPath,
  getPublicPagesTree,
  isPublicApiNotFound,
  PublicApiError,
  submitPopupLead,
  submitServiceRequest
} from "./api-client";

function publicMedia(id: string) {
  return {
    id,
    url: `/uploads/${id}.webp`,
    mimeType: "image/webp",
    width: 800,
    height: 600,
    altTextAr: "صورة",
    altTextEn: "Image",
    variants: []
  };
}

const featureCategory = {
  id: "category_1",
  nameAr: "إدارة المهام",
  nameEn: "Task Management",
  slugAr: "task-management",
  slugEn: "task-management"
};

const allCollectionRequirements = new Set([
  "features",
  "blog",
  "faqs",
  "onboarding",
  "pricing",
  "requestTypes"
] as const);

function publicFeature(id: string) {
  return {
    category: featureCategory,
    iconKey: "check-square",
    id,
    page: {
      id: `page_${id}`,
      slugAr: id,
      slugEn: id,
      titleAr: "ميزة",
      titleEn: "Feature"
    },
    pageId: `page_${id}`,
    summaryAr: "ملخص الميزة",
    summaryEn: "Feature summary",
    showOnIndex: true
  };
}

function publicCollectionsFetch(overrides: Record<string, unknown> = {}) {
  const payloads: Record<string, unknown> = {
    "/public/features": {
      indexPage: {
        id: "directory",
        purpose: "FEATURES_INDEX",
        slugAr: "المميزات",
        slugEn: "products"
      },
      categories: [featureCategory],
      items: [publicFeature("feature_1")],
      media: [publicMedia("media_shared"), publicMedia("media_feature")]
    },
    "/public/blog": {
      categories: [],
      featuredItems: [],
      items: [{ id: "post_1", titleAr: "مقال", titleEn: "Post" }],
      media: [publicMedia("media_shared"), publicMedia("media_blog")],
      pagination: { page: 1, pageSize: 6, totalItems: 1, totalPages: 1 },
      query: { category: "", q: "", tag: "" },
      tags: []
    },
    "/public/faqs": [],
    "/public/onboarding": {
      categories: [],
      items: [],
      media: [publicMedia("media_shared"), publicMedia("media_onboarding")]
    },
    "/public/pricing": { plans: [], modules: [], comparisonRows: [], media: [] },
    "/public/request-types": [],
    ...overrides
  };

  return vi.fn().mockImplementation((url: string) => {
    const path = new URL(url).pathname.replace("/api/v1", "");
    return Promise.resolve({
      json: () => Promise.resolve(payloads[path]),
      ok: true,
      status: 200,
      statusText: "OK"
    });
  });
}

describe("public API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses the configured API base URL", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1/");
    expect(getApiBaseUrl()).toBe("http://api.test/api/v1");
  });

  it("requests pages by encoded path", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ page: { id: "page_1" } }),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubGlobal("fetch", fetchMock);

    await getPublicPageByPath("/en/features");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/v1/public/page-by-path?path=%2Fen%2Ffeatures",
      expect.objectContaining({
        next: expect.objectContaining({
          revalidate: 60,
          tags: expect.arrayContaining(["public:all:v1", "public:shell:navigation"])
        })
      })
    );
  });

  it("strictly parses locale readiness from the public Page tree", async () => {
    const validEntry = {
      id: "page_features",
      purpose: "FEATURES_INDEX",
      titleAr: "المميزات",
      titleEn: "Features",
      slugAr: "المميزات",
      slugEn: "features",
      parentId: null,
      indexable: true,
      updatedAt: "2026-10-07T08:00:00.000Z",
      localeAvailability: { ar: true, en: true },
      template: { key: "features", nameAr: "المميزات", nameEn: "Features" }
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        json: () => Promise.resolve([validEntry]),
        ok: true,
        status: 200,
        statusText: "OK"
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve([{ ...validEntry, localeAvailability: undefined }]),
        ok: true,
        status: 200,
        statusText: "OK"
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicPagesTree()).resolves.toEqual([validEntry]);
    await expect(getPublicPagesTree()).rejects.toMatchObject({
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("keeps a valid popup sidecar and downgrades an invalid one to null", async () => {
    const validPopup = {
      id: "popup_1",
      kind: "OFFER",
      publicRevision: 1,
      delayMs: 3000,
      content: {
        headline: "Offer",
        description: "Description",
        benefits: [],
        ctaLabel: "",
        dismissLabel: "Don't show",
        closeLabel: "Close",
        imageAlt: "Offer image"
      },
      cta: null,
      media: {
        id: "media_1",
        url: "/uploads/media_1.webp",
        mimeType: "image/webp",
        width: 800,
        height: 600,
        altText: "Offer image",
        variants: []
      }
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ page: { id: "page_1" }, popup: validPopup }),
        ok: true,
        status: 200,
        statusText: "OK"
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({ page: { id: "page_1" }, popup: { ...validPopup, delayMs: 90_000 } }),
        ok: true,
        status: 200,
        statusText: "OK"
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicPageByPath("/")).resolves.toMatchObject({
      popup: validPopup,
      popups: [validPopup]
    });
    await expect(getPublicPageByPath("/")).resolves.toMatchObject({ popup: null, popups: [] });
    const scrollPopup = { ...validPopup, id: "another", trigger: { type: "SCROLL", percent: 90 } };
    const response = (popups: unknown) => ({
      json: async () => ({ page: { id: "page_1" }, popup: validPopup, popups }),
      ok: true
    });
    fetchMock
      .mockResolvedValueOnce(
        response([
          scrollPopup,
          { ...validPopup, id: "malformed", trigger: { type: "SCROLL", percent: 101 } },
          { ...scrollPopup, delayMs: 100 },
          validPopup
        ])
      )
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response("invalid"));
    await expect(getPublicPageByPath("/")).resolves.toMatchObject({
      popup: scrollPopup,
      popups: [scrollPopup, validPopup]
    });
    await expect(getPublicPageByPath("/")).resolves.toMatchObject({ popup: null, popups: [] });
    await expect(getPublicPageByPath("/")).resolves.toMatchObject({ popup: null, popups: [] });
  });

  it("requests the CMS-managed not-found composition by language", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ language: "en", page: { id: "page_not_found" } }),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubGlobal("fetch", fetchMock);

    await getPublicNotFoundPage("en");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/v1/public/not-found?language=en",
      expect.objectContaining({
        next: expect.objectContaining({
          revalidate: 60,
          tags: expect.arrayContaining(["public:routes"])
        })
      })
    );
  });

  it("bypasses persistent public-content caching during local development", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ page: { id: "page_1" } }),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal("fetch", fetchMock);

    await getPublicPageByPath("/");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/v1/public/page-by-path?path=%2F",
      expect.objectContaining({ cache: "no-store" })
    );
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty("next");
  });

  it("throws typed API errors for not-found responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found"
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicPageByPath("/missing-page")).rejects.toMatchObject({
      name: "PublicApiError",
      status: 404,
      statusText: "Not Found"
    });
    await expect(getPublicPageByPath("/missing-page")).rejects.toBeInstanceOf(PublicApiError);
    expect(isPublicApiNotFound(new PublicApiError("missing", 404, "Not Found"))).toBe(true);
  });

  it("posts service requests without auth headers", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ id: "submission_1" }),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubGlobal("fetch", fetchMock);

    await submitServiceRequest({
      country: "EG",
      email: "user@example.com",
      fullName: "Taskedin User",
      message: "I need help with a service request.",
      requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/v1/public/forms/service-request",
      expect.objectContaining({
        body: expect.stringContaining("user@example.com"),
        method: "POST"
      })
    );
  });

  it("posts popup leads to the isolated public endpoint and validates the receipt", async () => {
    const receipt = {
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEW",
      createdAt: "2026-09-29T20:00:00.000Z"
    };
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve(receipt),
      ok: true,
      status: 201,
      statusText: "Created"
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      submitPopupLead({
        popupCampaignId: "11111111-1111-4111-8111-111111111111",
        campaignPublicRevision: 2,
        pageId: "22222222-2222-4222-8222-222222222222",
        language: "en",
        idempotencyKey: "33333333-3333-4333-8333-333333333333",
        firstName: "Test",
        lastName: "Person",
        phone: "+20 100 000 0000",
        email: "person@example.com",
        companyName: "Taskedin",
        role: "Manager"
      })
    ).resolves.toEqual(receipt);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/v1/public/popup-leads",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("rejects malformed popup lead receipts through the shared invalid-response convention", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: () =>
          Promise.resolve({
            id: "not-a-uuid",
            status: "NEW",
            createdAt: "2026-09-29T20:00:00.000Z"
          }),
        ok: true,
        status: 201,
        statusText: "Created"
      })
    );

    await expect(
      submitPopupLead({
        popupCampaignId: "11111111-1111-4111-8111-111111111111",
        campaignPublicRevision: 2,
        pageId: "22222222-2222-4222-8222-222222222222",
        language: "en",
        idempotencyKey: "33333333-3333-4333-8333-333333333333",
        firstName: "Test",
        lastName: "Person",
        phone: "+20 100 000 0000",
        email: "person@example.com",
        companyName: "Taskedin",
        role: "Manager"
      })
    ).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("unwraps feature/blog envelopes into renderer-compatible collection arrays", async () => {
    vi.stubGlobal("fetch", publicCollectionsFetch());

    const collections = await getPublicCollections(allCollectionRequirements);

    expect(collections.features.map((feature) => feature.id)).toEqual(["feature_1"]);
    expect(collections.featureIndexPage?.slugEn).toBe("products");
    expect(collections.blogPosts.map((post) => post.id)).toEqual(["post_1"]);
    expect(collections.blogListing?.pagination.totalItems).toBe(1);
  });

  it("fetches only the requested Onboarding collection", async () => {
    const fetchMock = publicCollectionsFetch();
    vi.stubGlobal("fetch", fetchMock);

    const collections = await getPublicCollections(new Set(["onboarding"]));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/public/onboarding");
    expect(collections.onboarding.items).toEqual([]);
    expect(collections.features).toEqual([]);
    expect(collections.blogPosts).toEqual([]);
    expect(collections.faqs).toEqual([]);
    expect(collections.pricing.plans).toEqual([]);
    expect(collections.requestTypes).toEqual([]);
  });

  it("fetches only the collection endpoints required by a mixed Home", async () => {
    const fetchMock = publicCollectionsFetch();
    vi.stubGlobal("fetch", fetchMock);

    await getPublicCollections(new Set(["features", "pricing", "faqs", "blog"]), {
      blog: { featuredLimit: 3, language: "en", pageSize: 3 }
    });

    expect(
      fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname.replace("/api/v1", ""))
    ).toEqual(["/public/features", "/public/blog", "/public/faqs", "/public/pricing"]);
    expect(fetchMock.mock.calls.at(-1)?.[1]).toMatchObject({ cache: "no-store" });
  });

  it("returns renderer-compatible empty collections without making a request", async () => {
    const fetchMock = publicCollectionsFetch();
    vi.stubGlobal("fetch", fetchMock);

    const collections = await getPublicCollections(new Set());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(collections).toEqual({
      blogPosts: [],
      faqs: [],
      featureCategories: [],
      features: [],
      media: [],
      onboarding: { categories: [], items: [], media: [] },
      pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
      requestTypes: []
    });
  });

  it("deduplicates only requested media sidecars in canonical endpoint order", async () => {
    const fetchMock = publicCollectionsFetch();
    vi.stubGlobal("fetch", fetchMock);

    const collections = await getPublicCollections(new Set(["onboarding", "blog", "features"]));

    expect(collections.media.map((media) => media.id)).toEqual([
      "media_shared",
      "media_feature",
      "media_blog",
      "media_onboarding"
    ]);
  });

  it("fails closed only when a requested endpoint returns an invalid response", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/onboarding": []
      })
    );

    await expect(getPublicCollections(new Set(["features"]))).resolves.toMatchObject({
      features: [{ id: "feature_1" }],
      onboarding: { categories: [], items: [], media: [] }
    });
    await expect(getPublicCollections(new Set(["onboarding"]))).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("serializes bilingual Blog filters and pagination into the public request", async () => {
    const fetchMock = publicCollectionsFetch();
    vi.stubGlobal("fetch", fetchMock);

    await getPublicBlogPosts({
      category: "work-management",
      featuredLimit: 2,
      ids: ["10000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000002"],
      language: "ar",
      page: 3,
      pageSize: 6,
      q: "وضوح",
      tag: "clarity"
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/public/blog?category=work-management&featuredLimit=2&ids=10000000-0000-4000-8000-000000000001%2C10000000-0000-4000-8000-000000000002&language=ar&page=3&pageSize=6&q=%D9%88%D8%B6%D9%88%D8%AD&tag=clarity"
      ),
      expect.any(Object)
    );
  });

  it("deduplicates feature/blog/onboarding media sidecars in deterministic first-seen order", async () => {
    vi.stubGlobal("fetch", publicCollectionsFetch());

    const collections = await getPublicCollections(allCollectionRequirements);

    expect(collections.media.map((media) => media.id)).toEqual([
      "media_shared",
      "media_feature",
      "media_blog",
      "media_onboarding"
    ]);
  });

  it("rejects an invalid legacy onboarding array instead of leaking unchecked data", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/onboarding": []
      })
    );

    await expect(getPublicCollections(allCollectionRequirements)).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("rejects incomplete FAQ responses at the public validation boundary", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/faqs": [{ id: "legacy-faq", questionEn: "Incomplete" }]
      })
    );

    await expect(getPublicFaqs()).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("strictly parses collection media and returns normalized shared-schema values", async () => {
    const mediaWithoutDefault = publicMedia("media_normalized");
    delete (mediaWithoutDefault as { variants?: unknown }).variants;
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/features": {
          categories: [featureCategory],
          items: [],
          media: [mediaWithoutDefault]
        }
      })
    );

    const response = await getPublicFeatures();

    expect(response.media).toEqual([
      {
        id: "media_normalized",
        url: "/uploads/media_normalized.webp",
        mimeType: "image/webp",
        width: 800,
        height: 600,
        altTextAr: "صورة",
        altTextEn: "Image",
        variants: []
      }
    ]);
  });

  it("rejects strict collection media containing internal storage fields", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/blog": {
          items: [],
          media: [{ ...publicMedia("media_internal"), storageKey: "private/media.webp" }]
        }
      })
    );

    await expect(getPublicBlogPosts()).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("wraps malformed successful JSON responses in a typed invalid-response error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: () => Promise.reject(new SyntaxError("Unexpected end of JSON input")),
        ok: true,
        status: 200,
        statusText: "OK"
      })
    );

    await expect(getPublicPageByPath("/")).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("rejects a malformed feature envelope with the typed API error convention", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/features": { items: [], media: "not-an-array" }
      })
    );

    await expect(getPublicFeatures()).rejects.toMatchObject({
      name: "PublicApiError",
      status: 502,
      statusText: "Invalid Response"
    });
  });

  it("rejects a blog response missing its envelope instead of casting it to an array", async () => {
    vi.stubGlobal(
      "fetch",
      publicCollectionsFetch({
        "/public/blog": [{ id: "post_legacy_array" }]
      })
    );

    await expect(getPublicBlogPosts()).rejects.toBeInstanceOf(PublicApiError);
  });
});
