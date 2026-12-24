import type { PublicMedia } from "@taskedin/shared-types-validation";
import { LivePublicPageRenderer } from "../../../components/live-public-page-renderer";
import { PublicShell } from "../../../components/public-shell";
import { getApiBaseUrl } from "../../../lib/api-base-url";
import { getPublicBootstrap, getPublicCollections } from "../../../lib/api-client";
import { blogListingConfig, blogPostRequest } from "../../../lib/blog-listing-config";
import { asObject } from "../../../lib/i18n";
import { resolvePublicCollectionRequirements } from "../../../lib/public-collection-requirements";
import type { PublicPage, SupportedLanguage } from "../../../lib/types";

interface Snapshot {
  page: PublicPage;
  media: PublicMedia[];
  language: SupportedLanguage;
  expiresAt: number;
}

function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<Snapshot>;
  return (
    Number.isSafeInteger(data.expiresAt) &&
    Number(data.expiresAt) > Date.now() &&
    (data.language === "ar" || data.language === "en") &&
    Array.isArray(data.media) &&
    typeof data.page?.id === "string" &&
    Array.isArray(data.page.widgets) &&
    data.page.widgets.every(
      (widget) => widget?.status === "ACTIVE" && typeof widget?.widgetDefinition?.key === "string"
    )
  );
}

function previewMetadata(page: PublicPage, language: SupportedLanguage) {
  const suffix = language === "ar" ? "Ar" : "En";
  const seo = asObject(page.seoJson);
  const social = asObject(page.ogJson);
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const title =
    text(seo["metaTitle" + suffix]) || (language === "ar" ? page.titleAr : page.titleEn);
  const description = text(seo["metaDescription" + suffix]);
  return {
    title,
    description,
    socialTitle: text(social["title" + suffix]) || title,
    socialDescription: text(social["description" + suffix]) || description
  };
}

export async function renderPrivatePage(
  token: string,
  language: SupportedLanguage,
  documentNonce?: string
) {
  if (typeof token !== "string" || !/^[a-zA-Z0-9_-]{43}$/u.test(token)) return null;
  const response = await fetch(`${getApiBaseUrl()}/public/page-previews`, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const snapshot: unknown = await response.json();
  if (!isSnapshot(snapshot)) return null;
  const { page, expiresAt } = snapshot;
  const listing = blogListingConfig(page);
  const requirements = resolvePublicCollectionRequirements(page, language);
  const [site, collections] = await Promise.all([
    getPublicBootstrap(),
    getPublicCollections(requirements, {
      blog:
        page.purpose === "BLOG_POST" && page.publishedAt && listing.hasRelated
          ? blogPostRequest(page.id, language, listing)
          : {
              language,
              featuredLimit: listing.featuredLimit,
              pageSize: listing.hasGrid ? listing.pageSize : 3,
              ids:
                !listing.hasGrid && listing.selectedBlogPostIds.length
                  ? listing.selectedBlogPostIds
                  : undefined
            }
    })
  ]);
  const bootstrap = { ...site, media: [...site.media, ...snapshot.media], captcha: null };
  const blocks = await LivePublicPageRenderer({
    bootstrap,
    collections,
    language,
    page,
    privatePreview: { documentNonce }
  });
  return {
    expiresAt,
    language,
    ...previewMetadata(page, language),
    content: (
      <PublicShell
        bootstrap={bootstrap}
        language={language}
        page={page}
        preview
        languageSwitchHref={`/admin-preview/private?lang=${language === "ar" ? "en" : "ar"}`}
      >
        {blocks}
      </PublicShell>
    )
  };
}
