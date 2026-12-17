import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { ContentService } from "./content.service.js";

function createService(input: {
  category?: { id: string } | null;
  page?: { id: string; purpose: "FEATURE_DETAIL" | "STANDARD" } | null;
}) {
  const saved = {
    category: { id: "category-1" },
    categoryId: "category-1",
    iconKey: "layers",
    id: "feature-1",
    page: { id: "page-1", purpose: "FEATURE_DETAIL" },
    pageId: "page-1",
    showOnIndex: true,
    summaryAr: "ملخص",
    summaryEn: "Summary"
  };
  const prisma = {
    feature: { upsert: vi.fn().mockResolvedValue(saved) },
    featureCategory: {
      findUnique: vi
        .fn()
        .mockResolvedValue(input.category === undefined ? { id: "category-1" } : input.category)
    },
    page: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          input.page === undefined ? { id: "page-1", purpose: "FEATURE_DETAIL" } : input.page
        )
    }
  };
  const audit = { write: vi.fn().mockResolvedValue(undefined) };
  return {
    audit,
    prisma,
    service: new ContentService(prisma as never, audit as never)
  };
}

const dto = {
  categoryId: "category-1",
  ctaLabelAr: "  اعرف المزيد  ",
  ctaLabelEn: "  Learn more  ",
  iconKey: "layers" as const,
  showOnIndex: true,
  summaryAr: "  ملخص  ",
  summaryEn: "  Summary  "
};

describe("ContentService Feature metadata", () => {
  it("requires an existing Feature Detail Page and category", async () => {
    await expect(
      createService({ page: null }).service.upsertFeature("missing", dto)
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      createService({
        page: { id: "page-1", purpose: "STANDARD" }
      }).service.upsertFeature("page-1", dto)
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      createService({ category: null }).service.upsertFeature("page-1", dto)
    ).rejects.toThrow(/category was not found/i);
  });

  it("requires both localized summaries before a card can be shown publicly", async () => {
    const { prisma, service } = createService({});
    await expect(service.upsertFeature("page-1", { ...dto, summaryAr: " " })).rejects.toThrow(
      /Arabic and English summaries are required/i
    );
    expect(prisma.feature.upsert).not.toHaveBeenCalled();
  });

  it("trims summaries, upserts the Page relation, and records the audit event", async () => {
    const { audit, prisma, service } = createService({});
    await service.upsertFeature("page-1", dto, "staff-1");
    expect(prisma.feature.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          ctaLabelAr: "اعرف المزيد",
          ctaLabelEn: "Learn more",
          summaryAr: "ملخص",
          summaryEn: "Summary"
        }),
        update: expect.objectContaining({
          ctaLabelAr: "اعرف المزيد",
          ctaLabelEn: "Learn more",
          summaryAr: "ملخص",
          summaryEn: "Summary"
        }),
        where: { pageId: "page-1" }
      })
    );
    expect(audit.write).toHaveBeenCalledWith({
      action: "feature.upsert",
      actorId: "staff-1",
      entityId: "feature-1",
      entityType: "Feature"
    });
  });

  it("normalizes cleared optional CTA labels to null", async () => {
    const { prisma, service } = createService({});

    await service.upsertFeature("page-1", { ...dto, ctaLabelAr: "  ", ctaLabelEn: "" });

    expect(prisma.feature.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ ctaLabelAr: null, ctaLabelEn: null }),
        update: expect.objectContaining({ ctaLabelAr: null, ctaLabelEn: null })
      })
    );
  });
});

function blogService() {
  const saved = {
    id: "blog-1",
    titleAr: "عنوان",
    titleEn: "Title",
    slugAr: "article",
    slugEn: "article",
    tags: []
  };
  const prisma = {
    blogPost: {
      create: vi.fn().mockResolvedValue(saved),
      findUnique: vi.fn().mockResolvedValue(saved)
    }
  };
  const audit = { write: vi.fn().mockResolvedValue(undefined) };
  return { prisma, service: new ContentService(prisma as never, audit as never) };
}

describe("ContentService Blog CTA labels", () => {
  it("trims optional bilingual card-action labels before persistence", async () => {
    const { prisma, service } = blogService();

    await service.createBlogPost({
      titleAr: "عنوان",
      titleEn: "Title",
      slugAr: "article",
      slugEn: "article",
      ctaLabelAr: "  اقرأ المقال  ",
      ctaLabelEn: "  Read article  "
    });

    expect(prisma.blogPost.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        ctaLabelAr: "اقرأ المقال",
        ctaLabelEn: "Read article"
      })
    });
  });
});

function faqService(
  options: {
    category?: { key: string } | null;
    page?: { id: string } | null;
    externalLink?: { id: string } | null;
  } = {}
) {
  const saved = {
    id: "faq-1",
    categoryId: "faq-category-1",
    categoryKey: "product",
    questionAr: "سؤال",
    questionEn: "Question",
    answerAr: "<p>جواب</p>",
    answerEn: "<p>Answer</p>"
  };
  const prisma = {
    fAQCategory: {
      findUnique: vi
        .fn()
        .mockResolvedValue(options.category === undefined ? { key: "product" } : options.category),
      update: vi.fn().mockResolvedValue({ id: "faq-category-1", key: "product" })
    },
    fAQItem: {
      create: vi.fn().mockResolvedValue(saved),
      findUnique: vi.fn().mockResolvedValue({
        ...saved,
        relatedLabelAr: null,
        relatedLabelEn: null,
        relatedPageId: null,
        relatedExternalLinkKey: null,
        showOnHome: false,
        ordering: 0,
        status: "DRAFT"
      }),
      update: vi.fn().mockResolvedValue(saved)
    },
    page: {
      findUnique: vi
        .fn()
        .mockResolvedValue(options.page === undefined ? { id: "page-features" } : options.page)
    },
    externalLink: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          options.externalLink === undefined ? { id: "external-link-1" } : options.externalLink
        )
    }
  };
  const audit = { write: vi.fn().mockResolvedValue(undefined) };
  return { audit, prisma, service: new ContentService(prisma as never, audit as never) };
}

const publishedFaq = {
  categoryId: "faq-category-1",
  questionAr: "  سؤال  ",
  questionEn: "  Question  ",
  answerAr: "  <p>جواب</p>  ",
  answerEn: "  <p>Answer</p>  ",
  relatedLabelAr: "المميزات",
  relatedLabelEn: "Features",
  relatedPageId: "page-features",
  showOnHome: true,
  ordering: 1,
  status: "PUBLISHED" as const
};

describe("ContentService FAQ contracts", () => {
  it("derives the legacy category key, persists a safe related page, and audits creation", async () => {
    const { audit, prisma, service } = faqService();
    await service.createFaq(publishedFaq, "staff-1");
    expect(prisma.fAQItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          categoryId: "faq-category-1",
          categoryKey: "product",
          questionAr: "سؤال",
          questionEn: "Question",
          relatedPageId: "page-features"
        })
      })
    );
    expect(audit.write).toHaveBeenCalledWith({
      action: "faq.create",
      actorId: "staff-1",
      entityId: "faq-1",
      entityType: "FAQItem"
    });
  });

  it("blocks incomplete published answers and conflicting related destinations", async () => {
    await expect(
      faqService().service.createFaq({ ...publishedFaq, answerAr: "<p> </p>" })
    ).rejects.toThrow(/complete Arabic and English answers/i);
    await expect(
      faqService().service.createFaq({
        ...publishedFaq,
        relatedExternalLinkKey: "free_trial"
      })
    ).rejects.toThrow(/either a CMS page or an external-link key/i);
  });

  it("rejects missing category and related-page references", async () => {
    await expect(faqService({ category: null }).service.createFaq(publishedFaq)).rejects.toThrow(
      /category was not found/i
    );
    await expect(faqService({ page: null }).service.createFaq(publishedFaq)).rejects.toThrow(
      /related page was not found/i
    );
  });
});

function onboardingService(
  options: {
    category?: { id: string } | null;
    media?: Array<{ id: string; category: string; mimeType: string }>;
  } = {}
) {
  const saved = {
    id: "video-1",
    categoryId: "category-1",
    category: { id: "category-1" },
    titleAr: "مقدمة",
    titleEn: "Introduction"
  };
  const transaction = {
    onboardingVideo: {
      create: vi.fn().mockResolvedValue(saved),
      update: vi.fn().mockResolvedValue(saved),
      updateMany: vi.fn().mockResolvedValue({ count: 1 })
    }
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof transaction) => unknown) =>
      callback(transaction)
    ),
    mediaFile: { findMany: vi.fn().mockResolvedValue(options.media ?? []) },
    onboardingCategory: {
      findUnique: vi
        .fn()
        .mockResolvedValue(options.category === undefined ? { id: "category-1" } : options.category)
    },
    onboardingVideo: { findUnique: vi.fn().mockResolvedValue({ id: "video-1" }) }
  };
  const audit = { write: vi.fn().mockResolvedValue(undefined) };
  return {
    audit,
    prisma,
    service: new ContentService(prisma as never, audit as never),
    transaction
  };
}

describe("ContentService Onboarding contracts", () => {
  it("switches the single featured tutorial transactionally and records the audit event", async () => {
    const { audit, service, transaction } = onboardingService({
      media: [
        { id: "video-media", category: "VIDEO", mimeType: "video/mp4" },
        { id: "thumbnail-media", category: "IMAGE", mimeType: "image/webp" }
      ]
    });

    await service.createOnboardingVideo(
      {
        categoryId: "category-1",
        ctaLabelAr: "  شاهد الدرس  ",
        ctaLabelEn: "  Watch tutorial  ",
        titleAr: "مقدمة",
        titleEn: "Introduction",
        videoSourceUrl: "https://video.example.test/watch",
        uploadedMediaId: "video-media",
        thumbnailMediaId: "thumbnail-media",
        isFeatured: true
      },
      "staff-1"
    );

    expect(transaction.onboardingVideo.updateMany).toHaveBeenCalledWith({
      data: { isFeatured: false }
    });
    expect(transaction.onboardingVideo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isFeatured: true,
          categoryId: "category-1",
          ctaLabelAr: "شاهد الدرس",
          ctaLabelEn: "Watch tutorial"
        })
      })
    );
    expect(audit.write).toHaveBeenCalledWith({
      action: "onboarding_video.create",
      actorId: "staff-1",
      entityId: "video-1",
      entityType: "OnboardingVideo"
    });
  });

  it("rejects missing categories, non-HTTPS links, and incompatible media", async () => {
    await expect(
      onboardingService({ category: null }).service.createOnboardingVideo({
        categoryId: "missing",
        titleAr: "مقدمة",
        titleEn: "Introduction"
      })
    ).rejects.toThrow(/category was not found/i);

    await expect(
      onboardingService().service.createOnboardingVideo({
        titleAr: "مقدمة",
        titleEn: "Introduction",
        videoSourceUrl: "http://video.example.test/watch"
      })
    ).rejects.toThrow(/HTTPS/i);

    await expect(
      onboardingService({
        media: [{ id: "wrong-media", category: "IMAGE", mimeType: "image/png" }]
      }).service.createOnboardingVideo({
        titleAr: "مقدمة",
        titleEn: "Introduction",
        uploadedMediaId: "wrong-media"
      })
    ).rejects.toThrow(/valid video/i);
  });
});
