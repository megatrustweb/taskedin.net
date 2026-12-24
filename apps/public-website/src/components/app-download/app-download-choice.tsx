import type { CSSProperties } from "react";
import { defaultPublicTheme } from "@taskedin/shared-types-validation";
import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";
import { languageDirection } from "../../lib/i18n";
import { publicThemeStyle } from "../../lib/public-theme";
import type { PublicBootstrap, SupportedLanguage } from "../../lib/types";
import { PublicDocumentLanguage } from "../shell/public-document-language.client";
import { FloatingContact } from "../shell/floating-contact";
import { SystemBrand } from "../system/system-brand";
import { SystemArtwork } from "../system/system-artwork";
import { OfficialStoreBadge } from "../ui/official-store-badge";
import styles from "./app-download-choice.module.css";

type AppDownloadChoiceProps = {
  androidUrl?: string | null;
  iosUrl?: string | null;
  language?: SupportedLanguage;
  site?: PublicBootstrap | null;
  state?: "not-found" | "unavailable";
};

const labels = {
  en: {
    title: "Choose your store",
    help: "Continue with the official store for your device.",
    "not-found": "Download link not found",
    unavailable: "Download temporarily unavailable",
    retry: "Please return to Taskedin and try again later.",
    home: "Return to Taskedin",
    nav: "App download stores",
    ios: "Download Taskedin on the App Store",
    android: "Get Taskedin on Google Play"
  },
  ar: {
    title: "اختر متجر التطبيقات",
    help: "تابع إلى المتجر الرسمي المناسب لجهازك.",
    "not-found": "رابط التحميل غير موجود",
    unavailable: "التحميل غير متاح مؤقتًا",
    retry: "يرجى العودة إلى Taskedin والمحاولة مرة أخرى لاحقًا.",
    home: "العودة إلى Taskedin",
    nav: "متاجر تحميل التطبيق",
    ios: "تحميل Taskedin من App Store",
    android: "تحميل Taskedin من Google Play"
  }
};
export function AppDownloadChoice({
  site,
  androidUrl,
  iosUrl,
  language = site?.defaultLanguage ?? "en",
  state = "unavailable"
}: Readonly<AppDownloadChoiceProps>) {
  const ios = sanitizePublicHttpUrl(iosUrl);
  const android = sanitizePublicHttpUrl(androidUrl);
  const available = Boolean(ios && android);
  const t = labels[language];
  const theme = site?.theme ?? defaultPublicTheme;
  const home = site && language !== site.defaultLanguage ? "/" + language : "/";
  return (
    <>
      <PublicDocumentLanguage language={language} />
      <main
        className={`site-shell ${styles.page}`}
        data-motion-profile={theme.motion.profile}
        dir={languageDirection(language)}
        lang={language}
        style={publicThemeStyle(theme, language) as CSSProperties}
      >
        <SystemArtwork />
        <section className={styles.card} aria-labelledby="app-download-title">
          <header className={styles.header}>
            <SystemBrand language={language} branding={site?.branding} media={site?.media ?? []} />
            <h1 id="app-download-title">{available ? t.title : t[state]}</h1>
            <p className={styles.supportingCopy}>{available ? t.help : t.retry}</p>
          </header>
          {ios && android && (
            <nav aria-label={t.nav} className={styles.storeLinks}>
              <a
                aria-label={t.ios}
                className={styles.storeLink}
                href={ios}
                rel="noopener noreferrer"
                target="_blank"
              >
                <OfficialStoreBadge alt={t.ios} store="app-store" />
              </a>
              <a
                aria-label={t.android}
                className={styles.storeLink}
                href={android}
                rel="noopener noreferrer"
                target="_blank"
              >
                <OfficialStoreBadge alt={t.android} store="google-play" />
              </a>
            </nav>
          )}
          <a className={styles.returnLink} href={home}>
            {t.home}
          </a>
        </section>
        {site && <FloatingContact site={site} language={language} />}
      </main>
    </>
  );
}
