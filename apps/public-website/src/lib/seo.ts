import type { Metadata } from "next";
import {
  brandSummary,
  publishedSiteLink,
  formatSiteTitle,
  resolveSiteSeo,
  type SiteSeo
} from "@taskedin/shared-types-validation";
import type {
  JsonValue,
  PublicBlogPost,
  PublicBranding,
  PublicFaqItem,
  PublicPage,
  SupportedLanguage
} from "./types";
import { asObject, localizedString, pagePath, pageTitle } from "./i18n";
import { plainTextFromHtml } from "./rich-text";
import { hasPagePurpose } from "./page-purpose";
import { resolvePublicMediaUrl } from "./public-media";
import {
  configuredPublicOrigin,
  TASKEDIN_FAVICON_PATH,
  TASKEDIN_FAVICON_SIZE,
  TASKEDIN_SITE_DESCRIPTION,
  taskedinBrandNames,
  taskedinSiteName
} from "./site-metadata";

function jsonString(value: JsonValue | undefined, key: string) {
  const object = asObject(value);
  const candidate = object[key];
  return typeof candidate === "string" ? candidate : undefined;
}

export function siteBaseUrl(siteUrl?: string | null) {
  const origin = configuredPublicOrigin(siteUrl);
  if (!origin) throw new Error("A public site URL is required for deployed metadata.");
  return origin;
}

function metadataLink(input: string | null | undefined, siteUrl?: string | null) {
  return publishedSiteLink(input, siteBaseUrl(siteUrl));
}

export function canonicalForPage(
  page: PublicPage,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage,
  siteUrl?: string | null
) {
  const explicit = language === "ar" ? page.canonicalUrlAr : page.canonicalUrlEn;
  const override = metadataLink(explicit, siteUrl);
  if (override) return override;
  return `${siteBaseUrl(siteUrl)}${pagePath(page, language, defaultLanguage)}`;
}

export function alternateUrls(
  page: PublicPage,
  defaultLanguage: SupportedLanguage,
  siteUrl?: string | null
) {
  return {
    ar: `${siteBaseUrl(siteUrl)}${pagePath(page, "ar", defaultLanguage)}`,
    en: `${siteBaseUrl(siteUrl)}${pagePath(page, "en", defaultLanguage)}`
  };
}

export function metadataForPage(input: {
  siteSeo?: SiteSeo;
  page: PublicPage;
  language: SupportedLanguage;
  defaultLanguage: SupportedLanguage;
  siteUrl?: string | null;
  branding?: PublicBranding | null;
  faviconUrl?: string | null;
  faviconMimeType?: string | null;
  faviconSizes?: string | null;
  defaultOgImageUrl?: string | null;
}): Metadata {
  const seo = asObject(input.page.seoJson);
  const defaults = resolveSiteSeo(input.siteSeo);
  const pattern = input.language === "ar" ? defaults.titlePatternAr : defaults.titlePatternEn;
  const defaultDescription =
    input.language === "ar" ? defaults.descriptionAr : defaults.descriptionEn;
  const localizedTitle =
    jsonString(seo.title, input.language) ??
    jsonString(input.page.seoJson, input.language === "ar" ? "metaTitleAr" : "metaTitleEn") ??
    jsonString(input.page.seoJson, input.language === "ar" ? "titleAr" : "titleEn") ??
    pageTitle(input.page, input.language);
  const description =
    jsonString(seo.description, input.language) ??
    jsonString(
      input.page.seoJson,
      input.language === "ar" ? "metaDescriptionAr" : "metaDescriptionEn"
    ) ??
    jsonString(input.page.seoJson, input.language === "ar" ? "descriptionAr" : "descriptionEn") ??
    (defaultDescription || input.branding?.defaultSeoDescription) ??
    brandSummary(
      localizedString(input.language, {
        ar: input.branding?.brandShortDescriptionAr,
        en: input.branding?.brandShortDescriptionEn
      })
    ) ??
    TASKEDIN_SITE_DESCRIPTION;
  const alternates = alternateUrls(input.page, input.defaultLanguage, input.siteUrl);
  const ogImage = metadataLink(
    jsonString(input.page.ogJson, input.language === "ar" ? "imageAr" : "imageEn") ??
      jsonString(input.page.ogJson, "image") ??
      jsonString(input.page.ogJson, "imageUrl") ??
      input.defaultOgImageUrl,
    input.siteUrl
  );
  const explicitSocialTitle = jsonString(
    input.page.ogJson,
    input.language === "ar" ? "titleAr" : "titleEn"
  )?.trim();
  const ogTitle = explicitSocialTitle || localizedTitle;
  const ogDescription =
    jsonString(input.page.ogJson, input.language === "ar" ? "descriptionAr" : "descriptionEn") ??
    description;
  const faviconUrl = input.faviconUrl ?? TASKEDIN_FAVICON_PATH;
  const faviconMimeType = input.faviconMimeType ?? "image/png";
  const faviconSizes =
    input.faviconSizes ??
    (faviconUrl === TASKEDIN_FAVICON_PATH ? TASKEDIN_FAVICON_SIZE : undefined);
  const favicon = {
    type: faviconMimeType,
    url: faviconUrl,
    ...(faviconSizes ? { sizes: faviconSizes } : {})
  };
  const siteName = taskedinSiteName(input.branding);
  const isHome = hasPagePurpose(input.page, "HOME");
  const canonical = canonicalForPage(
    input.page,
    input.language,
    input.defaultLanguage,
    input.siteUrl
  );

  return {
    metadataBase: new URL(siteBaseUrl(input.siteUrl)),
    applicationName: siteName,
    title: isHome
      ? { absolute: siteName }
      : pattern
        ? {
            absolute: formatSiteTitle(
              pattern,
              localizedTitle,
              taskedinBrandNames(input.branding)[input.language]
            )
          }
        : localizedTitle,
    description,
    icons: {
      icon: [favicon],
      shortcut: [faviconUrl],
      apple: [favicon]
    },
    alternates: {
      canonical,
      languages: {
        ar: alternates.ar,
        en: alternates.en
      }
    },
    robots: input.page.indexable === false ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "website",
      title: isHome ? explicitSocialTitle || siteName : `${ogTitle} | ${siteName}`,
      description: ogDescription,
      images: ogImage ? [{ url: ogImage }] : undefined,
      locale: input.language,
      alternateLocale: input.language === "ar" ? "en" : "ar",
      url: canonical,
      siteName
    },
    twitter: {
      card: "summary",
      title: isHome ? explicitSocialTitle || siteName : `${ogTitle} | ${siteName}`,
      description: ogDescription,
      images: ogImage ? [ogImage] : undefined
    }
  };
}

export function pageImageJsonLd(input: {
  page: PublicPage;
  language: SupportedLanguage;
  defaultLanguage: SupportedLanguage;
  siteUrl?: string | null;
  media: readonly { id: string; url?: string | null; mimeType: string }[];
}) {
  const id = jsonString(input.page.seoJson, "imageMediaId");
  if (!id) return null;
  const image = input.media.find((m) => m.id === id && m.mimeType.startsWith("image/"));
  const url = resolvePublicMediaUrl(image?.url, siteBaseUrl(input.siteUrl));
  if (!url) return null;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    inLanguage: input.language,
    url: canonicalForPage(input.page, input.language, input.defaultLanguage, input.siteUrl),
    primaryImageOfPage: { "@type": "ImageObject", contentUrl: url, url }
  };
}

export function organizationJsonLd(branding?: PublicBranding | null, siteUrl?: string | null) {
  const names = taskedinBrandNames(branding);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    alternateName: names.ar,
    name: names.en,
    url: siteBaseUrl(siteUrl)
  };
}

export function websiteJsonLd(branding?: PublicBranding | null, siteUrl?: string | null) {
  const names = taskedinBrandNames(branding);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    alternateName: [names.ar, names.en],
    inLanguage: ["ar", "en"],
    name: taskedinSiteName(branding),
    url: siteBaseUrl(siteUrl)
  };
}

export function breadcrumbJsonLd(input: {
  page: PublicPage;
  language: SupportedLanguage;
  defaultLanguage: SupportedLanguage;
  siteUrl?: string | null;
}) {
  const parent = input.page.parent;
  const items = [...(parent ? [parent] : []), input.page].map((page, index) => ({
    "@type": "ListItem",
    item: `${siteBaseUrl(input.siteUrl)}${pagePath(page, input.language, input.defaultLanguage)}`,
    name: pageTitle(page, input.language),
    position: index + 1
  }));
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items
  };
}

export function faqPageJsonLd(faqs: PublicFaqItem[], language: SupportedLanguage) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      acceptedAnswer: {
        "@type": "Answer",
        text: plainTextFromHtml(localizedString(language, { ar: faq.answerAr, en: faq.answerEn }))
      },
      name: localizedString(language, { ar: faq.questionAr, en: faq.questionEn })
    }))
  };
}

export function serializeJsonLd(data: readonly unknown[]): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

export function blogPostingJsonLd(input: {
  post: PublicBlogPost;
  language: SupportedLanguage;
  defaultLanguage: SupportedLanguage;
  coverUrl?: string | null;
  siteUrl?: string | null;
}) {
  const { post, language, defaultLanguage, siteUrl } = input;
  const excerpt = language === "ar" ? post.excerptAr : post.excerptEn;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    dateModified: post.updatedAt,
    datePublished: post.publishedAt,
    headline: localizedString(language, { ar: post.titleAr, en: post.titleEn }),
    description: plainTextFromHtml(excerpt ?? "") || undefined,
    image: resolvePublicMediaUrl(input.coverUrl, siteBaseUrl(siteUrl)) ?? undefined,
    inLanguage: language,
    mainEntityOfPage: post.page
      ? canonicalForPage(post.page, language, defaultLanguage, siteUrl)
      : undefined
  };
}
