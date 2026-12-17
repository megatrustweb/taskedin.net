import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getPublicCollections, getPublicPageByPath, getPublicRedirect } from "../lib/api-client";
import { shouldShowLocalApiSetupFallback } from "../lib/public-route-errors";
import {
  breadcrumbJsonLd,
  blogPostingJsonLd,
  faqPageJsonLd,
  metadataForPage,
  organizationJsonLd,
  pageImageJsonLd,
  serializeJsonLd,
  siteBaseUrl,
  websiteJsonLd
} from "../lib/seo";
import { resolvePublicMediaUrl } from "../lib/public-media";
import { hasPagePurpose } from "../lib/page-purpose";
import { decodeCmsPathname } from "../lib/public-route-proxy";
import { LivePublicPageRenderer } from "../components/live-public-page-renderer";
import { PublicShell } from "../components/public-shell";
import { PublicPageLoaderPreferenceSync } from "../components/feedback/public-page-loader-preference";
import { blogListingConfig } from "../lib/blog-listing-config";
import { asObject } from "../lib/i18n";
import { resolvePublicCollectionRequirements } from "../lib/public-collection-requirements";
import type { PublicPageResponse } from "../lib/types";

interface PublicRouteProps {
  params?: Promise<{ segments?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export function requestPath(segments: string[] = []) {
  return decodeCmsPathname(segments.length === 0 ? "/" : `/${segments.join("/")}`);
}

async function resolveSegments(params?: PublicRouteProps["params"]) {
  const resolvedParams = params ? await params : {};
  return resolvedParams.segments;
}

function firstSearchValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function resolveBlogSearchParams(searchParams?: PublicRouteProps["searchParams"]) {
  const resolved = searchParams ? await searchParams : {};
  const rawPage = Number(firstSearchValue(resolved.page));
  return {
    category: firstSearchValue(resolved.category)?.trim() ?? "",
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
    q: firstSearchValue(resolved.q)?.trim().slice(0, 120) ?? "",
    tag: firstSearchValue(resolved.tag)?.trim() ?? ""
  };
}

export { blogListingConfig };

function LocalApiSetupFallback() {
  return (
    <main className="local-api-fallback">
      <section className="local-api-fallback__content" aria-labelledby="local-api-fallback-title">
        <p className="local-api-fallback__eyebrow">Local development</p>
        <h1 id="local-api-fallback-title">Public website is waiting for the CMS API.</h1>
        <p>
          Start Postgres and Redis, run the Prisma migration and seed, then start the backend API on
          port 4000. The public site renders only published CMS pages.
        </p>
        <pre>
          <code>{`docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
corepack pnpm prisma:migrate:dev
corepack pnpm db:seed
corepack pnpm --filter @taskedin/backend-api dev`}</code>
        </pre>
      </section>
    </main>
  );
}

export async function generateMetadata({
  params,
  searchParams
}: PublicRouteProps): Promise<Metadata> {
  try {
    const response = await getPublicPageByPath(requestPath(await resolveSegments(params)));
    if (response.siteSettings?.visitorNotice === "maintenance")
      return {
        title: response.language === "ar" ? "الموقع قيد الصيانة" : "Scheduled maintenance",
        robots: { index: false, follow: false }
      };
    const metadataMedia = (mediaId?: string | null, forSharing = false) => {
      const media = response.media.find((item) => item.id === mediaId);
      const url = resolvePublicMediaUrl(
        media?.url,
        forSharing ? siteBaseUrl(response.siteSettings?.siteUrl) : undefined
      );
      return url && media
        ? {
            mimeType: media.mimeType,
            sizes: media.width && media.height ? `${media.width}x${media.height}` : undefined,
            url
          }
        : null;
    };
    const favicon = metadataMedia(response.branding?.faviconMediaId);
    const defaultOgImage = metadataMedia(response.branding?.defaultOgImageMediaId, true);
    const openGraph = asObject(response.page.ogJson);
    const pageOgImage = metadataMedia(
      typeof openGraph.imageMediaId === "string" ? openGraph.imageMediaId : undefined,
      true
    );
    const metadata = metadataForPage({
      siteSeo: response.siteSettings?.seo,
      branding: response.branding,
      defaultOgImageUrl: pageOgImage?.url ?? defaultOgImage?.url,
      defaultLanguage: response.defaultLanguage,
      faviconMimeType: favicon?.mimeType,
      faviconSizes: favicon?.sizes,
      faviconUrl: favicon?.url,
      language: response.language,
      page: response.page,
      siteUrl: response.siteSettings?.siteUrl
    });
    if (hasPagePurpose(response.page, "BLOG_INDEX")) {
      const query = await resolveBlogSearchParams(searchParams);
      if (query.q || query.category || query.tag || query.page > 1) {
        return { ...metadata, robots: { follow: true, index: false } };
      }
    }
    return metadata;
  } catch {
    return {};
  }
}

export default async function PublicRoutePage({ params, searchParams }: PublicRouteProps) {
  const [segments, headerList] = await Promise.all([resolveSegments(params), headers()]);
  const documentNonce = headerList.get("x-nonce") ?? undefined;
  let response: PublicPageResponse | undefined;
  let resolvedPath = "/";
  let redirectTarget: string | undefined;
  let pageError: unknown;
  try {
    resolvedPath = requestPath(segments);
    response = await getPublicPageByPath(resolvedPath);
  } catch (error) {
    pageError = error;
    try {
      const redirectRecord = await getPublicRedirect(resolvedPath);
      redirectTarget = redirectRecord.targetPath;
    } catch (redirectError) {
      if (
        shouldShowLocalApiSetupFallback(pageError, resolvedPath) ||
        shouldShowLocalApiSetupFallback(redirectError, resolvedPath)
      ) {
        return <LocalApiSetupFallback />;
      }
      notFound();
    }
  }
  if (redirectTarget) redirect(redirectTarget);
  if (!response) notFound();
  if (response.siteSettings?.visitorNotice === "maintenance") {
    const arabic = response.language === "ar";
    return (
      <main
        className="shell-container"
        lang={response.language}
        dir={arabic ? "rtl" : "ltr"}
        style={{
          minHeight: "100svh",
          display: "grid",
          alignContent: "center",
          textAlign: "center"
        }}
      >
        <h1>{arabic ? "الموقع قيد الصيانة" : "We’ll be back soon"}</h1>
        <p>
          {arabic
            ? "نجري تحديثات على الموقع. يُرجى العودة لاحقًا."
            : "We’re updating the website. Please visit again later."}
        </p>
      </main>
    );
  }

  const requirements = resolvePublicCollectionRequirements(response.page, response.language);
  let blogOptions;
  if (requirements.has("blog")) {
    const blogQuery = await resolveBlogSearchParams(searchParams);
    const listingConfig = blogListingConfig(response.page);
    blogOptions = {
      blog:
        hasPagePurpose(response.page, "BLOG_INDEX") ||
        (listingConfig.hasGrid && !hasPagePurpose(response.page, "BLOG_POST"))
          ? {
              ...blogQuery,
              featuredLimit: listingConfig.featuredLimit,
              language: response.language,
              pageSize: listingConfig.pageSize
            }
          : hasPagePurpose(response.page, "BLOG_POST")
            ? {
                featuredLimit: listingConfig.featuredLimit,
                language: response.language,
                pageId: response.page.id,
                pageSize: 1
              }
            : {
                featuredLimit: listingConfig.featuredLimit,
                ids:
                  listingConfig.selectedBlogPostIds.length > 0
                    ? listingConfig.selectedBlogPostIds
                    : undefined,
                language: response.language,
                pageSize: 3
              }
    };
  }
  const loaded = await getPublicCollections(requirements, blogOptions);
  const category = hasPagePurpose(response.page, "FEATURES_INDEX")
    ? firstSearchValue((await searchParams)?.category)?.trim()
    : undefined;
  const selectedFeatureCategory = category
    ? loaded.featureCategories.find(
        (entry) => category === (response.language === "ar" ? entry.slugAr : entry.slugEn)
      )
    : undefined;
  const collections = selectedFeatureCategory
    ? { ...loaded, selectedFeatureCategoryId: selectedFeatureCategory.id }
    : loaded;
  const jsonLd = [
    pageImageJsonLd({
      page: response.page,
      media: response.media,
      language: response.language,
      defaultLanguage: response.defaultLanguage,
      siteUrl: response.siteSettings?.siteUrl
    }),
    organizationJsonLd(response.branding, response.siteSettings?.siteUrl),
    websiteJsonLd(response.branding, response.siteSettings?.siteUrl),
    breadcrumbJsonLd({
      defaultLanguage: response.defaultLanguage,
      language: response.language,
      page: response.page,
      siteUrl: response.siteSettings?.siteUrl
    }),
    hasPagePurpose(response.page, "FAQ")
      ? faqPageJsonLd(collections.faqs, response.language)
      : null,
    hasPagePurpose(response.page, "BLOG_POST")
      ? collections.blogPosts
          .filter((post) => post.page?.id === response.page.id)
          .map((post) =>
            blogPostingJsonLd({
              coverUrl:
                response.media.find((item) => item.id === post.coverMediaId)?.url ??
                collections.media.find((item) => item.id === post.coverMediaId)?.url,
              defaultLanguage: response.defaultLanguage,
              language: response.language,
              post,
              siteUrl: response.siteSettings?.siteUrl
            })
          )
      : null
  ]
    .flat()
    .filter(Boolean);

  return (
    <>
      <PublicPageLoaderPreferenceSync
        siteSettings={{
          publicPageLoaderEnabled: response.siteSettings?.publicPageLoaderEnabled ?? true
        }}
      />
      <PublicShell
        bootstrap={response}
        language={response.language}
        nonce={documentNonce}
        page={response.page}
        popups={response.popups}
      >
        <script
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
          nonce={documentNonce}
          type="application/ld+json"
        />
        <LivePublicPageRenderer
          bootstrap={response}
          collections={collections}
          language={response.language}
          page={response.page}
        />
      </PublicShell>
    </>
  );
}
