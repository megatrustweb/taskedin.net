import { headers } from "next/headers";

import { LivePublicPageRenderer } from "../components/live-public-page-renderer";
import { PublicShell } from "../components/public-shell";
import { getPublicBootstrap, getPublicNotFoundPage } from "../lib/api-client";
import { defaultLanguageFromEnv, normalizeSupportedLanguage } from "../lib/i18n";
import { emptyPublicCollections } from "../lib/empty-public-collections";
import type { PublicPage, PublicPageResponse, SupportedLanguage } from "../lib/types";

function fallbackPage(): PublicPage & { purpose: "NOT_FOUND" } {
  return {
    id: "public-page-not-found",
    indexable: false,
    purpose: "NOT_FOUND",
    slugAr: "page-not-found",
    slugEn: "page-not-found",
    titleAr: "الصفحة غير موجودة",
    titleEn: "Page Not Found",
    widgets: [
      {
        config: { primaryCtaLink: "/" },
        contentAr: {
          description:
            "قد يكون الرابط قد تغيّر أو لم يعد متاحاً. يمكنك العودة إلى الصفحة الرئيسية ومتابعة التصفح.",
          eyebrow: "خطأ 404",
          primaryCtaLabel: "العودة إلى الرئيسية",
          title: "عذراً، هذه الصفحة غير موجودة"
        },
        contentEn: {
          description:
            "The link may have changed or is no longer available. Return home to continue exploring Taskedin.",
          eyebrow: "Error 404",
          primaryCtaLabel: "Back to home",
          title: "Sorry, this page isn’t here"
        },
        id: "public-status-message",
        ordering: 0,
        status: "ACTIVE",
        widgetDefinition: {
          id: "public-status-message-definition",
          key: "status_message",
          nameAr: "رسالة حالة",
          nameEn: "Status Message"
        }
      }
    ]
  };
}

async function loadNotFoundResponse(
  language: SupportedLanguage
): Promise<PublicPageResponse | null> {
  try {
    return await getPublicNotFoundPage(language);
  } catch {
    try {
      const bootstrap = await getPublicBootstrap();
      return { ...bootstrap, language, page: fallbackPage(), popup: null };
    } catch {
      return null;
    }
  }
}

function alternatePath(
  pathname: string,
  language: SupportedLanguage,
  defaultLanguage: SupportedLanguage
) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "ar" || segments[0] === "en") segments.shift();
  const alternate = language === "ar" ? "en" : "ar";
  const prefix = alternate === defaultLanguage ? [] : [alternate];
  const pathSegments = [...prefix, ...segments];
  return pathSegments.length ? `/${pathSegments.join("/")}` : "/";
}

export function StandaloneNotFound({ language }: Readonly<{ language: SupportedLanguage }>) {
  const homeHref = language === defaultLanguageFromEnv() ? "/" : `/${language}`;
  return (
    <main className="error-page" dir={language === "ar" ? "rtl" : "ltr"}>
      <h1>404</h1>
      <p>{language === "ar" ? "الصفحة غير موجودة." : "Page not found."}</p>
      <a className="button" href={homeHref}>
        {language === "ar" ? "العودة إلى الرئيسية" : "Back to home"}
      </a>
    </main>
  );
}

export async function PublicNotFoundPage() {
  const headerList = await headers();
  const language = normalizeSupportedLanguage(headerList.get("x-taskedin-language"));
  const response = await loadNotFoundResponse(language);
  if (!response) return <StandaloneNotFound language={language} />;

  if (response.siteSettings?.visitorNotice === "maintenance") {
    const { MaintenanceBlock } = await import("../components/maintenance/maintenance-block");
    return <MaintenanceBlock data={response} serverTime={Date.now()} />;
  }
  const originalPath = headerList.get("x-taskedin-original-path") ?? "/";
  return (
    <PublicShell
      bootstrap={response}
      language={language}
      languageSwitchHref={alternatePath(originalPath, language, response.defaultLanguage)}
      nonce={headerList.get("x-nonce") ?? undefined}
      page={response.page}
    >
      <LivePublicPageRenderer
        bootstrap={response}
        collections={emptyPublicCollections()}
        language={language}
        page={response.page}
      />
    </PublicShell>
  );
}
