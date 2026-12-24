import { publishedSiteLink } from "@taskedin/shared-types-validation";
import {
  taskedinSiteName,
  TASKEDIN_TITLE_TEMPLATE
} from "@taskedin/shared-types-validation/public-site-identity";
import { Globe2, Search, SearchX } from "lucide-react";
import type { ReactNode } from "react";

import type { PagePurpose } from "../../features/page-builder/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { resolveMediaUrl } from "../../lib/media-picker";
import type { CmsPage, MediaFile } from "../../lib/types";
import { BidiUrl } from "../bidi-isolate";
import { LocalizedLanguageSelect, type LocalizedFieldLanguage } from "../localized-field";
import { useBranding } from "../shell/branding-context";
import type { PageFormValue } from "./page-form-values";
import styles from "./page-search-preview.module.css";

type PreviewProps = Readonly<{
  image?: MediaFile;
  defaultLanguage: LocalizedFieldLanguage;
  form: PageFormValue;
  language: LocalizedFieldLanguage;
  pages: CmsPage[];
  purpose: PagePurpose;
  siteUrl: string;
}>;

function searchResultUrl({
  defaultLanguage,
  form,
  language,
  pages,
  purpose,
  siteUrl
}: PreviewProps) {
  if (purpose === "NOT_FOUND") return null;
  const explicit = (language === "ar" ? form.canonicalUrlAr : form.canonicalUrlEn).trim();
  try {
    const url = new URL(explicit ? (publishedSiteLink(explicit, siteUrl) ?? "") : siteUrl);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (explicit) return url;

    const slug = language === "ar" ? "slugAr" : "slugEn";
    const segments: string[] = [];
    if (purpose !== "HOME") {
      if (!form[slug]) return null;
      segments.push(form[slug]);
      const byId = new Map(pages.map((page) => [page.id, page]));
      let id = form.parentId;
      while (id) {
        const parent = byId.get(id);
        if (!parent) return null;
        byId.delete(id);
        if (parent.purpose !== "HOME") segments.unshift(parent[slug]);
        id = parent.parentId ?? undefined;
      }
    }
    if (defaultLanguage !== language) segments.unshift(language);
    url.pathname = "/" + segments.join("/");
    url.search = "";
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function displayUrl(url: URL) {
  try {
    return decodeURI(url.href);
  } catch {
    return url.href;
  }
}

export function PageSearchPreview({
  onLanguageChange,
  children,
  ...props
}: PreviewProps & {
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  children: ReactNode;
}) {
  const { t } = useOptionalAdminI18n();
  const { form, language, purpose } = props;
  const url = searchResultUrl(props);
  const thumbnail = props.image && resolveMediaUrl(props.image);
  const branding = useBranding();
  const localizedTitle = (
    language === "ar"
      ? form.seo.metaTitleAr.trim() || form.titleAr
      : form.seo.metaTitleEn.trim() || form.titleEn
  ).trim();
  const title =
    purpose === "HOME"
      ? taskedinSiteName(branding)
      : localizedTitle && TASKEDIN_TITLE_TEMPLATE.replace("%s", () => localizedTitle);
  const description =
    (language === "ar" ? form.seo.metaDescriptionAr : form.seo.metaDescriptionEn).trim() ||
    branding?.defaultSeoDescription?.trim() ||
    (language === "ar"
      ? branding?.brandShortDescriptionAr
      : branding?.brandShortDescriptionEn
    )?.trim();
  const heading = t("pages.result.heading");
  const hidden = !form.indexable || purpose === "NOT_FOUND";

  return (
    <div className={styles.frame}>
      <div className={styles.layout}>
        {children}
        <aside aria-label={heading} className={`panel ${styles.preview}`} data-search-preview="">
          <header className={styles.heading}>
            <Search aria-hidden size={18} />
            <h2>{heading}</h2>
            <LocalizedLanguageSelect
              label={heading}
              language={language}
              onChange={onLanguageChange}
            />
          </header>
          <div className={styles.result} dir={language === "ar" ? "rtl" : "ltr"} lang={language}>
            <div className={styles.source}>
              <Globe2 aria-hidden size={18} />
              {url ? (
                <div>
                  <strong dir="ltr">{url.host}</strong>
                  <span dir="ltr">
                    <BidiUrl>{displayUrl(url)}</BidiUrl>
                  </span>
                </div>
              ) : (
                <span dir="auto">{t("pages.result.noUrl")}</span>
              )}
            </div>
            <div className={styles.snippet}>
              <div>
                <strong className={styles.title}>
                  {title || <bdi>{t("pages.result.noTitle")}</bdi>}
                </strong>
                <p>{description || <bdi>{t("pages.result.noDescription")}</bdi>}</p>
              </div>
              {thumbnail ? <img src={thumbnail} alt="" width={72} height={72} /> : null}
            </div>
          </div>
          {hidden ? (
            <small className={styles.warning}>
              <SearchX aria-hidden size={16} />
              {t("pages.result.noIndex")}
            </small>
          ) : null}
          {purpose === "HOME" ? <small>{t("pages.result.home")}</small> : null}
        </aside>
      </div>
    </div>
  );
}
