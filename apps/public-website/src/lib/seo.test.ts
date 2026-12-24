import { describe, expect, it, vi } from "vitest";
import {
  alternateUrls,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  canonicalForPage,
  faqPageJsonLd,
  metadataForPage,
  organizationJsonLd,
  pageImageJsonLd,
  serializeJsonLd,
  websiteJsonLd
} from "./seo";
import type { PublicPage } from "./types";

const page: PublicPage = {
  id: "page_1",
  indexable: true,
  purpose: "STANDARD",
  slugAr: "المميزات",
  slugEn: "features",
  titleAr: "المميزات",
  titleEn: "Features"
};

describe("SEO helpers", () => {
  it.each([
    ["en", "Product • Features", "Product features"],
    ["ar", "المميزات | المنتج", "خصائص المنتج"]
  ] as const)(
    "uses the %s site title and description and preserves authored overrides",
    (language, title, description) => {
      const options = {
        language,
        page,
        defaultLanguage: "en" as const,
        branding: { brandNameEn: "Product", brandNameAr: "المنتج" },
        siteSeo: {
          titlePatternEn: "{brand} • {title}",
          titlePatternAr: "{title} | {brand}",
          descriptionAr: "خصائص المنتج",
          descriptionEn: "Product features"
        }
      };
      expect(metadataForPage(options)).toMatchObject({ title: { absolute: title }, description });
      expect(
        metadataForPage({
          ...options,
          page: { ...page, seoJson: { description: { [language]: "Override" } } }
        }).description
      ).toBe("Override");
    }
  );
  it("separates the search thumbnail and social artwork, including on Home", () => {
    const data = {
      page: {
        ...page,
        purpose: "HOME" as const,
        seoJson: { imageMediaId: "primary" },
        ogJson: { imageMediaId: "share", titleEn: "A social headline" }
      },
      language: "en" as const,
      defaultLanguage: "ar" as const,
      siteUrl: "https://taskedin.example"
    };
    const metadata = metadataForPage({
      ...data,
      defaultOgImageUrl: "https://taskedin.example/share.jpg"
    });
    expect(metadata.openGraph).toMatchObject({
      title: "A social headline",
      images: [{ url: "https://taskedin.example/share.jpg" }]
    });
    expect(
      pageImageJsonLd({
        ...data,
        media: [{ id: "primary", mimeType: "image/png", url: "/uploads/primary.png" }]
      })
    ).toMatchObject({
      primaryImageOfPage: { contentUrl: "https://taskedin.example/uploads/primary.png" }
    });
    expect(pageImageJsonLd({ ...data, media: [] })).toBeNull();
  });
  it("keeps the article language, cover and canonical path consistent with the page", () => {
    const post = {
      id: "post",
      slugAr: "tasks",
      slugEn: "tasks",
      titleAr: "إدارة المهام",
      titleEn: "Task management",
      excerptAr: "<p>خطوات <strong>عملية</strong></p>",
      page: { ...page, slugEn: "tasks", slugAr: "tasks", purpose: "BLOG_POST" as const }
    };
    const input = {
      post,
      siteUrl: "https://taskedin.example",
      defaultLanguage: "en" as const
    };
    expect(
      blogPostingJsonLd({ ...input, language: "ar", coverUrl: "/uploads/plan.jpg" })
    ).toMatchObject({
      headline: post.titleAr,
      inLanguage: "ar",
      description: "خطوات عملية",
      image: "https://taskedin.example/uploads/plan.jpg",
      mainEntityOfPage: "https://taskedin.example/ar/tasks"
    });
    const en = blogPostingJsonLd({ ...input, language: "en", coverUrl: "data:text/plain,demo" });
    expect(en.mainEntityOfPage).toBe("https://taskedin.example/tasks");
    expect(en.description).toBeUndefined();
    expect(en.image).toBeUndefined();
  });

  it("encodes CMS text safely inside the structured data script", () => {
    const data = [{ headline: "Team </script> & <notes>" }];
    const payload = serializeJsonLd(data);
    expect(payload).not.toContain("<");
    expect(JSON.parse(payload)).toEqual(data);
  });

  it("moves localhost overrides and relative sharing URLs to the saved public domain", () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("PUBLIC_SITE_URL", "https://old.example");
    try {
      const saved = "https://new.example";
      const settings = {
        page: { ...page, canonicalUrlEn: "http://localhost:3000/en/articles" },
        defaultLanguage: "ar" as const,
        language: "en" as const,
        siteUrl: saved,
        defaultOgImageUrl: "/uploads/share.png"
      };
      const metadata = metadataForPage(settings);
      expect(metadata.metadataBase?.toString()).toBe(saved + "/");
      expect(metadata.alternates?.canonical).toBe(saved + "/en/articles");
      expect(metadata.openGraph).toMatchObject({
        url: saved + "/en/articles",
        images: [{ url: saved + "/uploads/share.png" }]
      });
      expect(
        canonicalForPage(
          { ...page, canonicalUrlEn: "https://external.example/guide" },
          "en",
          "ar",
          saved
        )
      ).toBe("https://external.example/guide");
      expect(canonicalForPage(page, "en", "ar", "http://localhost:3000")).toBe(
        "https://old.example/en/features"
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("builds canonical URLs from default-language routing", () => {
    expect(canonicalForPage(page, "ar", "ar", "https://taskedin.example")).toBe(
      "https://taskedin.example/المميزات"
    );
    expect(canonicalForPage(page, "en", "ar", "https://taskedin.example")).toBe(
      "https://taskedin.example/en/features"
    );
  });

  it("builds hreflang alternate URLs", () => {
    expect(alternateUrls(page, "ar", "https://taskedin.example")).toEqual({
      ar: "https://taskedin.example/المميزات",
      en: "https://taskedin.example/en/features"
    });
  });

  it("sets noindex when the CMS page is not indexable", () => {
    vi.stubEnv("PUBLIC_SITE_URL", "https://taskedin.example");
    const metadata = metadataForPage({
      defaultLanguage: "ar",
      language: "en",
      page: { ...page, indexable: false }
    });
    expect(metadata.robots).toEqual({ follow: false, index: false });
    vi.unstubAllEnvs();
  });

  it("uses the approved bilingual brand title and favicon for Home", () => {
    const metadata = metadataForPage({
      branding: { brandNameAr: "تاسكدين", brandNameEn: "Taskedin" },
      defaultLanguage: "ar",
      faviconMimeType: "image/png",
      siteSeo: {
        titlePatternAr: "{title} | {brand}",
        titlePatternEn: "{title} | {brand}",
        descriptionAr: "",
        descriptionEn: ""
      },
      faviconSizes: "100x96",
      faviconUrl: "https://cdn.taskedin.example/favicon.png",
      language: "ar",
      page: {
        ...page,
        purpose: "HOME",
        template: { key: "custom_home_preset" },
        seoJson: {
          metaDescriptionAr: "وصف الصفحة",
          metaTitleAr: "عنوان لا يستبدل اسم الموقع في الصفحة الرئيسية"
        }
      },
      siteUrl: "https://taskedin.example"
    });

    expect(metadata.title).toEqual({ absolute: "تاسكدين - Taskedin" });
    expect(metadata.description).toBe("وصف الصفحة");
    expect(metadata.icons).toEqual(
      expect.objectContaining({
        icon: [
          {
            sizes: "100x96",
            type: "image/png",
            url: "https://cdn.taskedin.example/favicon.png"
          }
        ],
        shortcut: ["https://cdn.taskedin.example/favicon.png"]
      })
    );
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({
        locale: "ar",
        siteName: "تاسكدين - Taskedin",
        title: "تاسكدين - Taskedin"
      })
    );
  });

  it("supports seeded meta keys and CMS Open Graph fallbacks on inner pages", () => {
    const metadata = metadataForPage({
      branding: { brandNameAr: "تاسكدين", brandNameEn: "Taskedin" },
      defaultLanguage: "ar",
      defaultOgImageUrl: "https://cdn.taskedin.example/default-og.png",
      language: "en",
      page: {
        ...page,
        seoJson: {
          metaDescriptionEn: "CMS description",
          metaTitleEn: "CMS page title"
        }
      },
      siteUrl: "https://taskedin.example"
    });

    expect(metadata.title).toBe("CMS page title");
    expect(metadata.description).toBe("CMS description");
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({
        alternateLocale: "ar",
        description: "CMS description",
        images: [{ url: "https://cdn.taskedin.example/default-og.png" }],
        locale: "en",
        title: "CMS page title | تاسكدين - Taskedin"
      })
    );
    expect(metadata.twitter).toEqual(
      expect.objectContaining({
        card: "summary",
        images: ["https://cdn.taskedin.example/default-og.png"]
      })
    );
  });

  it("builds breadcrumb structured data", () => {
    expect(
      breadcrumbJsonLd({
        defaultLanguage: "ar",
        language: "en",
        page: {
          ...page,
          parent: { ...page, id: "parent_1", slugEn: "features", titleEn: "Features" },
          slugEn: "reports",
          titleEn: "Reports"
        },
        siteUrl: "https://taskedin.example"
      })
    ).toEqual(
      expect.objectContaining({
        "@type": "BreadcrumbList",
        itemListElement: expect.arrayContaining([
          expect.objectContaining({ name: "Features", position: 1 }),
          expect.objectContaining({ name: "Reports", position: 2 })
        ])
      })
    );
  });

  it("builds FAQPage structured data", () => {
    expect(
      faqPageJsonLd(
        [
          {
            answerAr: "إجابة",
            answerEn: "<p>Answer <strong>safely</strong></p>",
            id: "faq_1",
            questionAr: "سؤال",
            questionEn: "Question"
          }
        ],
        "en"
      )
    ).toEqual(
      expect.objectContaining({
        "@type": "FAQPage",
        mainEntity: [
          expect.objectContaining({
            acceptedAnswer: expect.objectContaining({ text: "Answer safely" }),
            name: "Question"
          })
        ]
      })
    );
  });

  it("publishes bilingual Organization and WebSite identity schema", () => {
    const branding = { brandNameAr: "تاسكدين", brandNameEn: "Taskedin" };

    expect(organizationJsonLd(branding, "https://taskedin.example")).toEqual(
      expect.objectContaining({
        "@type": "Organization",
        alternateName: "تاسكدين",
        name: "Taskedin"
      })
    );
    expect(websiteJsonLd(branding, "https://taskedin.example")).toEqual(
      expect.objectContaining({
        "@type": "WebSite",
        alternateName: ["تاسكدين", "Taskedin"],
        inLanguage: ["ar", "en"],
        name: "تاسكدين - Taskedin"
      })
    );
  });
});
