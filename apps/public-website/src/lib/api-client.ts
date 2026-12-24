import {
  publicDataTags,
  publicAppDownloadOptionsResponseSchema,
  publicAppDownloadScanResponseSchema,
  publicCustomCodeSourceSchema,
  publicMediaSchema,
  publicPageTreeResponseSchema,
  publicPopupCampaignSchema,
  resolvePublicFaqs,
  resolvePublicOnboarding,
  resolvePublicPricing
} from "@taskedin/shared-types-validation";
import type {
  PublicAppDownloadOptionsResponse,
  PublicAppDownloadScanResponse
} from "@taskedin/shared-types-validation";
import type {
  PublicBlogPost,
  PublicBlogEnvelope,
  PublicBootstrap,
  PublicCollectionEnvelope,
  PublicCollections,
  PublicFaqItem,
  PublicFeature,
  PublicFeatureEnvelope,
  PublicPageResponse,
  PublicPageTreeEntry,
  PublicRedirect,
  PublicRequestType
} from "./types";
import { emptyPublicCollections } from "./empty-public-collections";
import type { relatedArticleLimit } from "./blog-listing-config";
import { parseRelatedArticles } from "./related-articles";
import {
  invalidPublicApiResponse as invalidResponse,
  publicRequest,
  PublicApiError,
  type NextFetchInit
} from "./public-api-request";
import type { PublicCollectionKey } from "./public-collection-requirements";

export { submitPopupLead, submitServiceRequest } from "./public-form-api-client";
export { PublicApiError };

export { getApiBaseUrl } from "./api-base-url";

export interface PublicBlogRequest {
  language?: "ar" | "en";
  q?: string;
  category?: string;
  tag?: string;
  page?: number;
  pageSize?: number;
  featuredLimit?: number;
  relatedLimit?: typeof relatedArticleLimit;
  pageId?: string;
  ids?: readonly string[];
}

function publicContentFetchInit(
  kind: Parameters<typeof publicDataTags>[0],
  path?: string
): NextFetchInit {
  return process.env.NODE_ENV === "development"
    ? { cache: "no-store" }
    : { next: { revalidate: 60, tags: publicDataTags(kind, path) } };
}

export function isPublicApiNotFound(error: unknown) {
  return error instanceof PublicApiError && error.status === 404;
}

export function getPublicBootstrap() {
  return publicRequest<PublicBootstrap>("/public/bootstrap", publicContentFetchInit("bootstrap"));
}

export async function getPublicPageByPath(path: string) {
  const query = new URLSearchParams({ path });
  const response = await publicRequest<PopupEnvelope>(
    `/public/page-by-path?${query.toString()}`,
    publicContentFetchInit("page", path)
  );
  return withValidatedPopup(response);
}

export async function getPublicNotFoundPage(language: "ar" | "en") {
  const query = new URLSearchParams({ language });
  const response = await publicRequest<PopupEnvelope>(
    `/public/not-found?${query.toString()}`,
    publicContentFetchInit("page", "/" + language + "/system-not-found")
  );
  return withValidatedPopup(response);
}

type PopupEnvelope = Omit<PublicPageResponse, "popup" | "popups"> & {
  popup?: unknown;
  popups?: unknown;
};

function withValidatedPopup({ popup, popups, ...page }: PopupEnvelope): PublicPageResponse {
  // The ordered list is authoritative, including an empty list. A bad campaign
  // must not disable its valid neighbours or resurrect a stale single result.
  const entries = popups === undefined ? [popup] : Array.isArray(popups) ? popups : [];
  const seen = new Set<string>();
  const campaigns = entries.flatMap((entry: unknown) => {
    if (entry == null) return [];
    const parsed = publicPopupCampaignSchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data.id)) return [];
    seen.add(parsed.data.id);
    return [parsed.data];
  });
  return { ...page, popup: campaigns[0] ?? null, popups: campaigns };
}

export async function getPublicPagesTree(): Promise<PublicPageTreeEntry[]> {
  const path = "/public/pages/tree";
  const response = await publicRequest<unknown>(path, publicContentFetchInit("routes"));
  const parsed = publicPageTreeResponseSchema.safeParse(response);
  if (!parsed.success) throw invalidResponse(path);
  return parsed.data;
}

function parseCollectionEnvelope<T>(value: unknown, path: string): PublicCollectionEnvelope<T> {
  if (
    value === null ||
    typeof value !== "object" ||
    !Array.isArray((value as Record<string, unknown>).items) ||
    !Array.isArray((value as Record<string, unknown>).media)
  ) {
    throw invalidResponse(path);
  }

  const envelope = value as { items: unknown[]; media: unknown[] };
  const media = publicMediaSchema.array().safeParse(envelope.media);
  if (!media.success) throw invalidResponse(path);

  return { items: envelope.items as T[], media: media.data };
}

export function getPublicFeatures() {
  return publicFeatureCollectionRequest("/public/features");
}

async function publicFeatureCollectionRequest(path: string): Promise<PublicFeatureEnvelope> {
  const response = await publicRequest<unknown>(path, publicContentFetchInit("features"));
  const envelope = parseCollectionEnvelope<PublicFeature>(response, path);
  if (
    response === null ||
    typeof response !== "object" ||
    !Array.isArray((response as Record<string, unknown>).categories)
  ) {
    throw invalidResponse(path);
  }
  const { categories, indexPage } = response as PublicFeatureEnvelope;
  return {
    ...envelope,
    categories,
    ...(indexPage?.purpose === "FEATURES_INDEX" &&
    typeof indexPage.slugAr === "string" &&
    typeof indexPage.slugEn === "string"
      ? { indexPage }
      : {})
  };
}

function parseBlogEnvelope(value: unknown, path: string): PublicBlogEnvelope {
  const envelope = parseCollectionEnvelope<PublicBlogPost>(value, path);
  if (value === null || typeof value !== "object") throw invalidResponse(path);
  const record = value as Record<string, unknown>;
  const pagination = record.pagination as Partial<PublicBlogEnvelope["pagination"]> | undefined;
  const query = record.query as Partial<PublicBlogEnvelope["query"]> | undefined;
  if (
    !Array.isArray(record.featuredItems) ||
    !Array.isArray(record.categories) ||
    !Array.isArray(record.tags) ||
    !pagination ||
    !query ||
    !Number.isInteger(pagination.page) ||
    !Number.isInteger(pagination.pageSize) ||
    !Number.isInteger(pagination.totalItems) ||
    !Number.isInteger(pagination.totalPages) ||
    typeof query.q !== "string" ||
    typeof query.category !== "string" ||
    typeof query.tag !== "string"
  ) {
    throw invalidResponse(path);
  }
  return {
    ...envelope,
    featuredItems: record.featuredItems as PublicBlogPost[],
    ...(record.relatedItems === undefined
      ? {}
      : { relatedItems: parseRelatedArticles(record.relatedItems) }),
    categories: record.categories as PublicBlogEnvelope["categories"],
    tags: record.tags as PublicBlogEnvelope["tags"],
    pagination: pagination as PublicBlogEnvelope["pagination"],
    query: query as PublicBlogEnvelope["query"]
  };
}

export async function getPublicBlogPosts(request: PublicBlogRequest = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(request)) {
    if (Array.isArray(value)) {
      if (value.length > 0) query.set(key, value.join(","));
    } else if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }
  const path = `/public/blog${query.size ? `?${query.toString()}` : ""}`;
  return parseBlogEnvelope(
    await publicRequest<unknown>(path, publicContentFetchInit("blog")),
    path
  );
}

export async function getPublicFaqs() {
  const input = await publicRequest<unknown>("/public/faqs", publicContentFetchInit("faqs"));
  const resolved = resolvePublicFaqs(input);
  if (!resolved.data) throw invalidResponse("/public/faqs");
  return resolved.data satisfies PublicFaqItem[];
}

export async function getPublicOnboarding() {
  const input = await publicRequest<unknown>(
    "/public/onboarding",
    publicContentFetchInit("onboarding")
  );
  const resolved = resolvePublicOnboarding(input);
  if (!resolved.data) throw invalidResponse("/public/onboarding");
  return resolved.data;
}

export async function getPublicPricing() {
  // A plan can switch from numeric pricing to a private quote between requests.
  const input = await publicRequest<unknown>("/public/pricing", { cache: "no-store" });
  const resolved = resolvePublicPricing(input);
  if (!resolved.data) throw invalidResponse("/public/pricing");
  return resolved.data;
}

export function getPublicRequestTypes() {
  return publicRequest<PublicRequestType[]>(
    "/public/request-types",
    publicContentFetchInit("requestTypes")
  );
}

export async function getPublicAppDownloadScan(
  pageWidgetId: string,
  userAgent?: string
): Promise<PublicAppDownloadScanResponse> {
  const path = `/public/app-download/${encodeURIComponent(pageWidgetId)}/scan`;
  const input = await publicRequest<unknown>(path, {
    cache: "no-store",
    ...(userAgent ? { headers: { "user-agent": userAgent } } : {})
  });
  const parsed = publicAppDownloadScanResponseSchema.safeParse(input);
  if (!parsed.success) throw invalidResponse(path);
  return parsed.data;
}

export async function getPublicAppDownloadOptions(
  pageWidgetId: string
): Promise<PublicAppDownloadOptionsResponse> {
  const path = `/public/app-download/${encodeURIComponent(pageWidgetId)}/options`;
  const input = await publicRequest<unknown>(path, { cache: "no-store" });
  const parsed = publicAppDownloadOptionsResponseSchema.safeParse(input);
  if (!parsed.success) throw invalidResponse(path);
  return parsed.data;
}

export async function getPublicCustomCodeSource(pageWidgetId: string, language: "ar" | "en") {
  const query = new URLSearchParams({ language });
  const path = `/public/custom-code/${encodeURIComponent(pageWidgetId)}?${query.toString()}`;
  const input = await publicRequest<unknown>(path, { cache: "no-store" });
  const parsed = publicCustomCodeSourceSchema.safeParse(input);
  if (
    !parsed.success ||
    parsed.data.pageWidgetId !== pageWidgetId ||
    parsed.data.language !== language
  ) {
    throw invalidResponse(path);
  }
  return parsed.data;
}

export function getPublicRedirect(path: string, language?: string) {
  const query = new URLSearchParams({ path });
  if (language) query.set("language", language);
  return publicRequest<PublicRedirect>(
    `/public/redirect?${query.toString()}`,
    publicContentFetchInit("redirects")
  );
}

export async function getPublicCollections(
  requirements: ReadonlySet<PublicCollectionKey>,
  options: { blog?: PublicBlogRequest } = {}
): Promise<PublicCollections> {
  const [featureEnvelope, blogEnvelope, faqs, onboarding, pricing, requestTypes] =
    await Promise.all([
      requirements.has("features") ? getPublicFeatures() : Promise.resolve(null),
      requirements.has("blog") ? getPublicBlogPosts(options.blog) : Promise.resolve(null),
      requirements.has("faqs") ? getPublicFaqs() : Promise.resolve(null),
      requirements.has("onboarding") ? getPublicOnboarding() : Promise.resolve(null),
      requirements.has("pricing") ? getPublicPricing() : Promise.resolve(null),
      requirements.has("requestTypes") ? getPublicRequestTypes() : Promise.resolve(null)
    ]);

  const mediaById = new Map(
    [
      ...(featureEnvelope?.media ?? []),
      ...(blogEnvelope?.media ?? []),
      ...(onboarding?.media ?? []),
      ...(pricing?.media ?? [])
    ].map((media) => [media.id, media])
  );
  const empty = emptyPublicCollections();

  return {
    features: featureEnvelope?.items ?? empty.features,
    ...(featureEnvelope?.indexPage ? { featureIndexPage: featureEnvelope.indexPage } : {}),
    featureCategories: featureEnvelope?.categories ?? empty.featureCategories,
    blogPosts: blogEnvelope?.items ?? empty.blogPosts,
    ...(blogEnvelope ? { blogListing: blogEnvelope } : {}),
    faqs: faqs ?? empty.faqs,
    onboarding: onboarding ?? empty.onboarding,
    pricing: pricing ?? empty.pricing,
    requestTypes: requestTypes ?? empty.requestTypes,
    media: mediaById.size > 0 ? [...mediaById.values()] : empty.media
  };
}
