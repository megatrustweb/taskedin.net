"use client";

import { ChevronDown } from "lucide-react";
import type { MutableRefObject, ReactNode } from "react";

import type { TemplateSummary } from "../../features/page-builder/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../lib/types";
import type { AdminEditorIssue } from "../../features/editor-safety/editor-issues";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput } from "../ui";
import {
  localizedPagePurpose,
  localizedPageStatus,
  localizedPageValue,
  localizedTemplateName,
  localizedTemplateSelectionLabel
} from "./page-localization";
import type { PageFormChange, PageFormManualState, PageFormValue } from "./page-form-values";
import { canonicalPageUrl, normalizePageSlug } from "./page-slug";
import { pageIssueMessage } from "./page-form-validation";

export function PageBasicSection({
  sourceTemplate,
  onPreviewLanguageChange,
  change,
  defaultLanguage,
  form,
  formId,
  issues,
  lockParent = false,
  manual,
  pages,
  showStatus,
  siteUrl,
  slugErrors,
  templateMode,
  templates
}: Readonly<{
  change: PageFormChange;
  sourceTemplate?: ReactNode;
  onPreviewLanguageChange?: (language: "ar" | "en") => void;
  defaultLanguage: "ar" | "en";
  form: PageFormValue;
  formId: string;
  issues?: readonly AdminEditorIssue[];
  lockParent?: boolean;
  manual: MutableRefObject<PageFormManualState>;
  pages: CmsPage[];
  showStatus: boolean;
  siteUrl: string;
  slugErrors: { ar?: string; en?: string };
  templateMode: "select" | "readonly";
  templates: TemplateSummary[];
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const selectedTemplate = templates.find((template) => template.id === form.templateId);

  return (
    <details className="panel page-form-section" id={`${formId}-basic-panel`} open tabIndex={-1}>
      <summary className="page-form-section__heading">
        <div>
          <h2 id={`${formId}-basic`}>{t("pages.form.basic.title")}</h2>
          <p>
            {t(
              showStatus
                ? "pages.form.basic.description.status"
                : "pages.form.basic.description.indexing"
            )}
          </p>
        </div>
        <ChevronDown aria-hidden size={19} />
      </summary>
      <div className="page-form-section__body">
        <div className="page-form-grid page-form-grid--identity">
          <LocalizedField
            errors={{
              ar: pageIssueMessage(issues ?? [], "titleAr"),
              en: pageIssueMessage(issues ?? [], "titleEn")
            }}
            id="page-title"
            onLanguageChange={onPreviewLanguageChange}
            initialLanguage={locale}
            label={t("pages.form.title.label")}
            onChange={(language, next) =>
              change((current) => {
                const slugKey = language === "ar" ? "slugAr" : "slugEn";
                const titleKey = language === "ar" ? "titleAr" : "titleEn";
                const slug = manual.current[slugKey] ? current[slugKey] : normalizePageSlug(next);
                const parent = pages.find((candidate) => candidate.id === current.parentId);
                const canonicalKey = language === "ar" ? "canonicalUrlAr" : "canonicalUrlEn";
                const canonicalManualKey = language === "ar" ? "canonicalAr" : "canonicalEn";
                const ogKey = language === "ar" ? "titleAr" : "titleEn";
                const ogManualKey = language === "ar" ? "ogTitleAr" : "ogTitleEn";
                return {
                  ...current,
                  [titleKey]: next,
                  [slugKey]: slug,
                  [canonicalKey]: manual.current[canonicalManualKey]
                    ? current[canonicalKey]
                    : canonicalPageUrl(
                        siteUrl,
                        language,
                        slug,
                        language === "ar" ? parent?.slugAr : parent?.slugEn,
                        defaultLanguage
                      ),
                  openGraph: manual.current[ogManualKey]
                    ? current.openGraph
                    : { ...current.openGraph, [ogKey]: next }
                };
              })
            }
            required
            value={{ ar: form.titleAr, en: form.titleEn }}
          />
          <LocalizedField
            direction="ltr"
            errors={{
              ar: slugErrors.ar ?? pageIssueMessage(issues ?? [], "slugAr"),
              en: slugErrors.en ?? pageIssueMessage(issues ?? [], "slugEn")
            }}
            id="page-slug"
            onLanguageChange={onPreviewLanguageChange}
            initialLanguage={locale}
            label={t("pages.form.slug.label")}
            onChange={(language, next) => {
              const normalized = normalizePageSlug(next);
              manual.current[language === "ar" ? "slugAr" : "slugEn"] = true;
              change((current) => {
                const parent = pages.find((candidate) => candidate.id === current.parentId);
                const canonicalKey = language === "ar" ? "canonicalUrlAr" : "canonicalUrlEn";
                const canonicalManualKey = language === "ar" ? "canonicalAr" : "canonicalEn";
                return {
                  ...current,
                  [language === "ar" ? "slugAr" : "slugEn"]: normalized,
                  [canonicalKey]: manual.current[canonicalManualKey]
                    ? current[canonicalKey]
                    : canonicalPageUrl(
                        siteUrl,
                        language,
                        normalized,
                        language === "ar" ? parent?.slugAr : parent?.slugEn,
                        defaultLanguage
                      )
                };
              });
            }}
            required
            value={{ ar: form.slugAr, en: form.slugEn }}
          />
        </div>
        <div className="page-form-grid page-form-grid--settings">
          {templateMode === "select" ? (
            <Field
              error={pageIssueMessage(issues ?? [], "templateId")}
              htmlFor="page-template"
              hint={t("pages.form.template.hint")}
              label={t("pages.form.template.label")}
            >
              <SelectInput
                aria-invalid={Boolean(pageIssueMessage(issues ?? [], "templateId")) || undefined}
                id="page-template"
                onChange={(event) =>
                  change((current) => ({ ...current, templateId: event.target.value }))
                }
                required
                value={form.templateId}
              >
                {!templates.length ? (
                  <option value="">{t("pages.form.template.empty")}</option>
                ) : null}
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {localizedTemplateSelectionLabel(template, i18n)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          ) : (
            (sourceTemplate ?? (
              <Field label={t("pages.form.template.source")}>
                <div className="page-template-readonly">
                  <strong>
                    {selectedTemplate
                      ? localizedTemplateName(
                          locale,
                          selectedTemplate,
                          t("pages.form.template.unavailable")
                        )
                      : t("pages.form.template.unavailable")}
                  </strong>
                  <span>
                    {selectedTemplate
                      ? localizedPagePurpose(selectedTemplate.purpose, i18n)
                      : t("pages.form.purpose.unavailable")}
                  </span>
                </div>
              </Field>
            ))
          )}
          <Field
            error={pageIssueMessage(issues ?? [], "parentId")}
            htmlFor="page-parent"
            label={t("pages.form.parent.label")}
          >
            <SelectInput
              id="page-parent"
              disabled={lockParent}
              onChange={(event) =>
                change((current) => {
                  const parent = pages.find((candidate) => candidate.id === event.target.value);
                  return {
                    ...current,
                    parentId: event.target.value,
                    canonicalUrlAr: manual.current.canonicalAr
                      ? current.canonicalUrlAr
                      : canonicalPageUrl(
                          siteUrl,
                          "ar",
                          current.slugAr,
                          parent?.slugAr,
                          defaultLanguage
                        ),
                    canonicalUrlEn: manual.current.canonicalEn
                      ? current.canonicalUrlEn
                      : canonicalPageUrl(
                          siteUrl,
                          "en",
                          current.slugEn,
                          parent?.slugEn,
                          defaultLanguage
                        )
                  };
                })
              }
              value={form.parentId ?? ""}
            >
              <option value="">{t("pages.form.parent.none")}</option>
              {pages.map((page) => (
                <option key={page.id} value={page.id}>
                  {localizedPageValue(
                    locale,
                    { ar: page.titleAr, en: page.titleEn },
                    t("common.values.unavailable")
                  )}
                </option>
              ))}
            </SelectInput>
          </Field>
          {showStatus ? (
            <Field
              error={pageIssueMessage(issues ?? [], "status")}
              htmlFor="page-status"
              label={t("pages.form.status.label")}
            >
              <SelectInput
                id="page-status"
                onChange={(event) =>
                  change((current) => ({ ...current, status: event.target.value }))
                }
                value={form.status}
              >
                <option value="DRAFT">{localizedPageStatus("DRAFT", i18n)}</option>
                <option value="PUBLISHED">{localizedPageStatus("PUBLISHED", i18n)}</option>
                <option value="ARCHIVED">{localizedPageStatus("ARCHIVED", i18n)}</option>
              </SelectInput>
            </Field>
          ) : null}
          <label className="page-index-toggle">
            <input
              checked={form.indexable}
              id="page-indexable"
              onChange={(event) =>
                change((current) => ({ ...current, indexable: event.target.checked }))
              }
              type="checkbox"
            />
            <span>
              <strong>{t("pages.form.indexable.label")}</strong>
              <small>{t("pages.form.indexable.description")}</small>
            </span>
          </label>
        </div>
      </div>
    </details>
  );
}
