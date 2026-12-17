import { ChevronDown } from "lucide-react";
import type { MutableRefObject } from "react";

import type { MediaFile } from "../../lib/types";
import type { AdminEditorIssue } from "../../features/editor-safety/editor-issues";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import { MediaPicker } from "../media/media-picker";
import type { PageFormChange, PageFormManualState, PageFormValue } from "./page-form-values";
import { pageIssueMessage } from "./page-form-validation";

export function PageMetadataSections({
  onSelectPageImage,
  initiallyOpen = true,
  onPreviewLanguageChange,
  change,
  form,
  formId,
  issues = [],
  manual
}: Readonly<{
  change: PageFormChange;
  onSelectPageImage?: (image: MediaFile) => void;
  initiallyOpen?: boolean;
  onPreviewLanguageChange?: (language: "ar" | "en") => void;
  form: PageFormValue;
  formId: string;
  issues?: readonly AdminEditorIssue[];
  manual: MutableRefObject<PageFormManualState>;
}>) {
  const { locale, number, t } = useOptionalAdminI18n();

  return (
    <div className="page-form-section-pair">
      <details
        className="panel page-form-section"
        id={`${formId}-search-panel`}
        open={initiallyOpen}
        tabIndex={-1}
      >
        <summary className="page-form-section__heading">
          <div>
            <h2 id={`${formId}-seo`}>{t("pages.metadata.search.title")}</h2>
            <p>{t("pages.metadata.search.description")}</p>
          </div>
          <ChevronDown aria-hidden size={19} />
        </summary>
        <div className="page-form-section__body">
          <div className="page-form-grid page-form-grid--seo">
            <LocalizedField
              errors={{
                ar: pageIssueMessage(issues, "seo.metaTitleAr"),
                en: pageIssueMessage(issues, "seo.metaTitleEn")
              }}
              id="page-seo-title"
              onLanguageChange={onPreviewLanguageChange}
              hint={t("pages.metadata.seoTitleHint", { count: number(60) })}
              initialLanguage={locale}
              label={t("pages.metadata.seoTitle")}
              onChange={(language, next) =>
                change((current) => ({
                  ...current,
                  seo: {
                    ...current.seo,
                    [language === "ar" ? "metaTitleAr" : "metaTitleEn"]: next
                  },
                  openGraph: manual.current[language === "ar" ? "ogTitleAr" : "ogTitleEn"]
                    ? current.openGraph
                    : { ...current.openGraph, [language === "ar" ? "titleAr" : "titleEn"]: next }
                }))
              }
              value={{ ar: form.seo.metaTitleAr, en: form.seo.metaTitleEn }}
            />
            <LocalizedField
              errors={{
                ar: pageIssueMessage(issues, "seo.focusKeyphraseAr"),
                en: pageIssueMessage(issues, "seo.focusKeyphraseEn")
              }}
              id="page-focus-keyphrase"
              hint={t("pages.metadata.focusKeyphraseHint")}
              initialLanguage={locale}
              label={t("pages.metadata.focusKeyphrase")}
              onChange={(language, next) =>
                change((current) => ({
                  ...current,
                  seo: {
                    ...current.seo,
                    [language === "ar" ? "focusKeyphraseAr" : "focusKeyphraseEn"]: next
                  }
                }))
              }
              value={{ ar: form.seo.focusKeyphraseAr, en: form.seo.focusKeyphraseEn }}
            />
            <LocalizedField
              errors={{
                ar: pageIssueMessage(issues, "seo.metaDescriptionAr"),
                en: pageIssueMessage(issues, "seo.metaDescriptionEn")
              }}
              id="page-seo-description"
              onLanguageChange={onPreviewLanguageChange}
              hint={t("pages.metadata.metaDescriptionHint", { count: number(160) })}
              initialLanguage={locale}
              kind="textarea"
              label={t("pages.metadata.metaDescription")}
              onChange={(language, next) =>
                change((current) => ({
                  ...current,
                  seo: {
                    ...current.seo,
                    [language === "ar" ? "metaDescriptionAr" : "metaDescriptionEn"]: next
                  },
                  openGraph: manual.current[
                    language === "ar" ? "ogDescriptionAr" : "ogDescriptionEn"
                  ]
                    ? current.openGraph
                    : {
                        ...current.openGraph,
                        [language === "ar" ? "descriptionAr" : "descriptionEn"]: next
                      }
                }))
              }
              rows={3}
              value={{ ar: form.seo.metaDescriptionAr, en: form.seo.metaDescriptionEn }}
            />
            <LocalizedField
              direction="ltr"
              errors={{
                ar: pageIssueMessage(issues, "canonicalUrlAr"),
                en: pageIssueMessage(issues, "canonicalUrlEn")
              }}
              id="page-canonical"
              onLanguageChange={onPreviewLanguageChange}
              initialLanguage={locale}
              label={t("pages.metadata.canonicalUrl")}
              onChange={(language, next) => {
                manual.current[language === "ar" ? "canonicalAr" : "canonicalEn"] = true;
                change((current) => ({
                  ...current,
                  [language === "ar" ? "canonicalUrlAr" : "canonicalUrlEn"]: next
                }));
              }}
              value={{ ar: form.canonicalUrlAr, en: form.canonicalUrlEn }}
            />
            <div id="page-seo-image" tabIndex={-1}>
              <MediaPicker
                allowedCategories={["LOGO", "OG_IMAGE", "IMAGE"]}
                label={t("pages.metadata.pageImage")}
                recommendedSize="1200 × 1200"
                onSelectMedia={onSelectPageImage}
                onChange={(imageMediaId) =>
                  change((current) => ({ ...current, seo: { ...current.seo, imageMediaId } }))
                }
                value={form.seo.imageMediaId}
              />
              <small className="muted">{t("pages.metadata.pageImageHint")}</small>
            </div>
          </div>
        </div>
      </details>

      <details
        className="panel page-form-section"
        id={`${formId}-social-panel`}
        open={initiallyOpen}
        tabIndex={-1}
      >
        <summary className="page-form-section__heading">
          <div>
            <h2 id={`${formId}-social`}>{t("pages.metadata.social.title")}</h2>
            <p>{t("pages.metadata.social.description")}</p>
          </div>
          <ChevronDown aria-hidden size={19} />
        </summary>
        <div className="page-form-section__body">
          <div className="page-form-grid page-form-grid--social">
            <LocalizedField
              errors={{
                ar: pageIssueMessage(issues, "openGraph.titleAr"),
                en: pageIssueMessage(issues, "openGraph.titleEn")
              }}
              id="page-og-title"
              initialLanguage={locale}
              label={t("pages.metadata.ogTitle")}
              onChange={(language, next) => {
                manual.current[language === "ar" ? "ogTitleAr" : "ogTitleEn"] = true;
                change((current) => ({
                  ...current,
                  openGraph: {
                    ...current.openGraph,
                    [language === "ar" ? "titleAr" : "titleEn"]: next
                  }
                }));
              }}
              value={{ ar: form.openGraph.titleAr, en: form.openGraph.titleEn }}
            />
            <LocalizedField
              errors={{
                ar: pageIssueMessage(issues, "openGraph.descriptionAr"),
                en: pageIssueMessage(issues, "openGraph.descriptionEn")
              }}
              id="page-og-description"
              initialLanguage={locale}
              kind="textarea"
              label={t("pages.metadata.ogDescription")}
              onChange={(language, next) => {
                manual.current[language === "ar" ? "ogDescriptionAr" : "ogDescriptionEn"] = true;
                change((current) => ({
                  ...current,
                  openGraph: {
                    ...current.openGraph,
                    [language === "ar" ? "descriptionAr" : "descriptionEn"]: next
                  }
                }));
              }}
              rows={3}
              value={{ ar: form.openGraph.descriptionAr, en: form.openGraph.descriptionEn }}
            />
            <div id="page-og-image" tabIndex={-1}>
              <MediaPicker
                allowedCategories={["OG_IMAGE", "IMAGE", "LOGO"]}
                recommendedSize="1200 × 630"
                label={t("pages.metadata.ogImage")}
                onChange={(imageMediaId) =>
                  change((current) => ({
                    ...current,
                    openGraph: { ...current.openGraph, imageMediaId }
                  }))
                }
                value={form.openGraph.imageMediaId}
              />
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
