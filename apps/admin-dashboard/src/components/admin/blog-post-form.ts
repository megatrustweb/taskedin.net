import type { AdminLocale } from "../../i18n/admin-locale";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { localInputInstant, localScheduleInput } from "../../lib/local-date";
import type { BlogPost, PageStatus } from "../../lib/types";

export interface BlogPostForm {
  titleAr: string;
  titleEn: string;
  slugAr: string;
  slugEn: string;
  excerptAr: string;
  excerptEn: string;
  ctaLabelAr: string;
  ctaLabelEn: string;
  contentAr: string;
  contentEn: string;
  authorNameAr: string;
  authorNameEn: string;
  readingTimeMinutesAr: string;
  readingTimeMinutesEn: string;
  pageId: string;
  categoryId: string;
  tagIds: string[];
  coverMediaId: string;
  isFeatured: boolean;
  featuredOrder: string;
  status: PageStatus;
  publishedAt: string;
  originalPublishedAt?: string;
  scheduledAt: string;
  canonicalUrlAr: string;
  canonicalUrlEn: string;
  indexable: boolean;
}

const emptyForm: BlogPostForm = {
  titleAr: "",
  titleEn: "",
  slugAr: "",
  slugEn: "",
  excerptAr: "",
  excerptEn: "",
  ctaLabelAr: "",
  ctaLabelEn: "",
  contentAr: "",
  contentEn: "",
  authorNameAr: "",
  authorNameEn: "",
  readingTimeMinutesAr: "",
  readingTimeMinutesEn: "",
  pageId: "",
  categoryId: "",
  tagIds: [],
  coverMediaId: "",
  isFeatured: false,
  featuredOrder: "0",
  status: "DRAFT",
  publishedAt: "",
  scheduledAt: "",
  canonicalUrlAr: "",
  canonicalUrlEn: "",
  indexable: true
};

export function blogPostForm(item?: BlogPost | null): BlogPostForm {
  if (!item) return { ...emptyForm, tagIds: [] };
  return {
    titleAr: item.titleAr,
    titleEn: item.titleEn,
    slugAr: item.slugAr,
    slugEn: item.slugEn,
    excerptAr: item.excerptAr ?? "",
    excerptEn: item.excerptEn ?? "",
    ctaLabelAr: item.ctaLabelAr ?? "",
    ctaLabelEn: item.ctaLabelEn ?? "",
    contentAr: item.contentAr ?? "",
    contentEn: item.contentEn ?? "",
    authorNameAr: item.authorNameAr ?? "",
    authorNameEn: item.authorNameEn ?? "",
    readingTimeMinutesAr: item.readingTimeMinutesAr?.toString() ?? "",
    readingTimeMinutesEn: item.readingTimeMinutesEn?.toString() ?? "",
    pageId: item.pageId ?? "",
    categoryId: item.categoryId ?? "",
    tagIds: item.tags?.map(({ tag }) => tag.id) ?? [],
    coverMediaId: item.coverMediaId ?? "",
    isFeatured: item.isFeatured,
    featuredOrder: item.featuredOrder.toString(),
    status: item.status,
    publishedAt: localScheduleInput(item.publishedAt),
    originalPublishedAt: item.publishedAt ?? undefined,
    scheduledAt: localScheduleInput(item.scheduledAt),
    canonicalUrlAr: item.canonicalUrlAr ?? "",
    canonicalUrlEn: item.canonicalUrlEn ?? "",
    indexable: item.indexable
  };
}

export function publicationError(form: BlogPostForm | null, now = Date.now()) {
  if (!form || (!form.publishedAt && !form.originalPublishedAt)) return null;
  const instant = localInputInstant(form.publishedAt);
  return instant && Date.parse(instant) < now ? null : "content.blog.validation.pastPublication";
}

export function publicationPayload(form: BlogPostForm): { publishedAt?: string } {
  // Omission keeps sub-minute precision and the original offset at a DST overlap.
  if (form.publishedAt === localScheduleInput(form.originalPublishedAt)) return {};
  const instant = localInputInstant(form.publishedAt);
  if (!instant || publicationError(form)) throw new Error("Invalid publication date");
  return { publishedAt: instant };
}

function optionalString(value: string) {
  const trimmed = value.trim();
  return trimmed || undefined;
}

function optionalNumber(value: string) {
  return value ? Number(value) : undefined;
}

export function localizedBlogPostValue(
  locale: AdminLocale,
  valueAr: string | null | undefined,
  valueEn: string | null | undefined,
  fallback: string
) {
  const preferred = locale === "ar" ? valueAr : valueEn;
  const secondary = locale === "ar" ? valueEn : valueAr;
  return preferred?.trim() || secondary?.trim() || fallback;
}

export function blogPostValidationKey(form: BlogPostForm): AdminMessageKey | null {
  if (![form.titleAr, form.titleEn, form.slugAr, form.slugEn].every((value) => value.trim())) {
    return "content.blog.validation.requiredIdentity";
  }
  if (form.scheduledAt && Number.isNaN(new Date(form.scheduledAt).getTime())) {
    return "content.blog.validation.invalidSchedule";
  }
  return publicationError(form);
}

export function blogPostPayload(form: BlogPostForm) {
  return {
    titleAr: form.titleAr.trim(),
    titleEn: form.titleEn.trim(),
    slugAr: form.slugAr.trim(),
    slugEn: form.slugEn.trim(),
    pageId: optionalString(form.pageId),
    categoryId: optionalString(form.categoryId),
    tagIds: [...new Set(form.tagIds)],
    excerptAr: optionalString(form.excerptAr),
    excerptEn: optionalString(form.excerptEn),
    ctaLabelAr: form.ctaLabelAr.trim() || null,
    ctaLabelEn: form.ctaLabelEn.trim() || null,
    contentAr: optionalString(form.contentAr),
    contentEn: optionalString(form.contentEn),
    authorNameAr: optionalString(form.authorNameAr),
    authorNameEn: optionalString(form.authorNameEn),
    readingTimeMinutesAr: optionalNumber(form.readingTimeMinutesAr),
    readingTimeMinutesEn: optionalNumber(form.readingTimeMinutesEn),
    coverMediaId: optionalString(form.coverMediaId),
    isFeatured: form.isFeatured,
    featuredOrder: Number(form.featuredOrder || 0),
    status: form.status,
    ...publicationPayload(form),
    canonicalUrlAr: optionalString(form.canonicalUrlAr),
    canonicalUrlEn: optionalString(form.canonicalUrlEn),
    indexable: form.indexable
  };
}
