import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import {
  publicFaqCategoryKeySchema,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation";
import { loadPublicMedia } from "./public-media-loader.js";

// Questions and tutorials expose category labels only for active categories.
const categorySelect = {
  id: true,
  key: true,
  nameAr: true,
  nameEn: true,
  ordering: true,
  isActive: true
} as const;

function activeCategory(category: FaqRow["category"]) {
  return category?.isActive === true
    ? {
        id: category.id,
        key: category.key,
        nameAr: category.nameAr,
        nameEn: category.nameEn,
        ordering: category.ordering
      }
    : null;
}

function publicRichTextHasContent(value: string | null | undefined): boolean {
  if (!value) return false;
  return (
    value
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi, " ")
      .replace(/\s+/g, " ")
      .trim().length > 0
  );
}

function faqSelect() {
  return {
    id: true,
    categoryKey: true,
    questionAr: true,
    questionEn: true,
    answerAr: true,
    answerEn: true,
    showOnHome: true,
    ordering: true,
    category: { select: categorySelect },
    relatedLabelAr: true,
    relatedLabelEn: true,
    relatedExternalLinkKey: true,
    relatedPage: {
      select: {
        id: true,
        titleAr: true,
        titleEn: true,
        slugAr: true,
        slugEn: true,
        status: true,
        parent: {
          select: {
            id: true,
            slugAr: true,
            slugEn: true,
            status: true
          }
        }
      }
    }
  } satisfies Prisma.FAQItemSelect;
}

type FaqRow = Prisma.FAQItemGetPayload<{ select: ReturnType<typeof faqSelect> }>;

// A related action requires two labels and one unambiguous, reachable destination.
function projectPublicFaq(row: FaqRow) {
  const categoryKey = publicFaqCategoryKeySchema.safeParse(row.categoryKey).success
    ? row.categoryKey
    : null;
  const labelAr = row.relatedLabelAr?.trim();
  const labelEn = row.relatedLabelEn?.trim();
  const internalPageIsReachable =
    row.relatedPage?.status === "PUBLISHED" &&
    (!row.relatedPage.parent || row.relatedPage.parent.status === "PUBLISHED");
  const externalLinkKey = publicFaqCategoryKeySchema.safeParse(row.relatedExternalLinkKey).success
    ? row.relatedExternalLinkKey
    : null;
  const hasConflictingTargets = Boolean(internalPageIsReachable && externalLinkKey);
  const relatedAction =
    labelAr && labelEn && !hasConflictingTargets && internalPageIsReachable && row.relatedPage
      ? {
          kind: "internal" as const,
          labelAr,
          labelEn,
          page: {
            id: row.relatedPage.id,
            titleAr: row.relatedPage.titleAr,
            titleEn: row.relatedPage.titleEn,
            slugAr: row.relatedPage.slugAr,
            slugEn: row.relatedPage.slugEn,
            parent:
              row.relatedPage.parent?.status === "PUBLISHED"
                ? {
                    id: row.relatedPage.parent.id,
                    slugAr: row.relatedPage.parent.slugAr,
                    slugEn: row.relatedPage.parent.slugEn
                  }
                : null
          }
        }
      : labelAr && labelEn && !hasConflictingTargets && externalLinkKey
        ? {
            kind: "external" as const,
            labelAr,
            labelEn,
            externalLinkKey
          }
        : null;
  return {
    id: row.id,
    categoryKey,
    questionAr: row.questionAr,
    questionEn: row.questionEn,
    answerAr: row.answerAr,
    answerEn: row.answerEn,
    showOnHome: row.showOnHome,
    ordering: row.ordering,
    category: activeCategory(row.category),
    relatedAction
  };
}

export async function loadPublicFaqs(prisma: PrismaService) {
  const rows = await prisma.fAQItem.findMany({
    where: { status: "PUBLISHED" },
    select: faqSelect(),
    orderBy: [{ ordering: "asc" }, { updatedAt: "desc" }]
  });
  return rows
    .filter(
      (row) =>
        Boolean(row.questionAr.trim()) &&
        Boolean(row.questionEn.trim()) &&
        publicRichTextHasContent(row.answerAr) &&
        publicRichTextHasContent(row.answerEn)
    )
    .map(projectPublicFaq);
}

function onboardingSelect() {
  return {
    id: true,
    titleAr: true,
    titleEn: true,
    descriptionAr: true,
    descriptionEn: true,
    ctaLabelAr: true,
    ctaLabelEn: true,
    videoSourceUrl: true,
    uploadedMediaId: true,
    thumbnailMediaId: true,
    durationSeconds: true,
    isFeatured: true,
    ordering: true,
    category: {
      select: categorySelect
    }
  } satisfies Prisma.OnboardingVideoSelect;
}

function onboardingCategorySelect() {
  return {
    id: true,
    key: true,
    nameAr: true,
    nameEn: true,
    ordering: true
  } satisfies Prisma.OnboardingCategorySelect;
}

type OnboardingRow = Prisma.OnboardingVideoGetPayload<{
  select: ReturnType<typeof onboardingSelect>;
}>;

// Uploaded files go through the media library. External videos must use HTTPS.
function projectPublicOnboarding(row: OnboardingRow) {
  const sanitizedVideoUrl = sanitizePublicHttpUrl(row.videoSourceUrl);
  return {
    id: row.id,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    ctaLabelAr: row.ctaLabelAr,
    ctaLabelEn: row.ctaLabelEn,
    category: activeCategory(row.category),
    durationSeconds: row.durationSeconds,
    isFeatured: row.isFeatured,
    ordering: row.ordering,
    videoSourceUrl: sanitizedVideoUrl?.startsWith("https://") ? sanitizedVideoUrl : null,
    uploadedMediaId: row.uploadedMediaId,
    thumbnailMediaId: row.thumbnailMediaId
  };
}

export async function loadPublicOnboarding(prisma: PrismaService) {
  const [rows, categories] = await Promise.all([
    prisma.onboardingVideo.findMany({
      where: { status: "PUBLISHED" },
      select: onboardingSelect(),
      orderBy: [{ ordering: "asc" }, { updatedAt: "desc" }, { id: "asc" }]
    }),
    prisma.onboardingCategory.findMany({
      where: { isActive: true },
      select: onboardingCategorySelect(),
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }]
    })
  ]);
  const items = rows.map(projectPublicOnboarding);
  const mediaIds = items.flatMap((item) =>
    [item.thumbnailMediaId, item.uploadedMediaId].filter((mediaId): mediaId is string =>
      Boolean(mediaId)
    )
  );
  return {
    items,
    categories,
    media: await loadPublicMedia(prisma, mediaIds)
  };
}
