"use client";

import { useMemo, useState } from "react";

import type { CmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import { Field, SelectInput, TextInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupFormState } from "./popup-editor-state";
import type { PopupEditorIssue } from "./popup-editor-errors";
import styles from "./popup-editor.module.css";

interface TargetPage {
  id: string;
  status: string;
  titleAr: string;
  titleEn: string;
}

export function filterPopupTargetPages<T extends TargetPage>(
  pages: readonly T[],
  query: string
): T[] {
  const normalized = query.trim().toLocaleLowerCase();
  return pages.filter(
    (page) =>
      page.status === "PUBLISHED" &&
      (!normalized ||
        page.titleAr.toLocaleLowerCase().includes(normalized) ||
        page.titleEn.toLocaleLowerCase().includes(normalized))
  );
}

export function PopupTargetingFields({
  issues = [],
  onChange,
  pages,
  value
}: Readonly<{
  issues?: PopupEditorIssue[];
  onChange: (value: PopupFormState) => void;
  pages: CmsDestinationOptions["pages"];
  value: PopupFormState;
}>) {
  const { locale, plural, t } = useOptionalAdminI18n();
  const [query, setQuery] = useState("");
  const visiblePages = useMemo(() => filterPopupTargetPages(pages, query), [pages, query]);

  return (
    <>
      <Field
        error={issueMessage(issues, "popup-target-mode")}
        errorId="popup-target-mode-error"
        htmlFor="popup-target-mode"
        label={t("popups.target.scope")}
      >
        <SelectInput
          aria-describedby={
            issueMessage(issues, "popup-target-mode") ? "popup-target-mode-error" : undefined
          }
          aria-invalid={Boolean(issueMessage(issues, "popup-target-mode")) || undefined}
          id="popup-target-mode"
          onChange={(event) =>
            onChange({
              ...value,
              targetMode: event.target.value as PopupFormState["targetMode"],
              targetPageIds: event.target.value === "ALL_PAGES" ? [] : value.targetPageIds
            })
          }
          value={value.targetMode}
        >
          <option value="ALL_PAGES">{t("popups.target.allPublic")}</option>
          <option value="SELECTED_PAGES">{t("popups.target.selected")}</option>
        </SelectInput>
      </Field>
      {value.targetMode === "ALL_PAGES" ? (
        <div className="notice" id="popup-target-pages" tabIndex={-1}>
          {t("popups.target.allPagesConflict")}
        </div>
      ) : (
        <>
          <Field
            htmlFor="popup-page-search"
            hint={plural("popups.target.selectedCount", value.targetPageIds.length)}
            label={t("popups.target.search")}
          >
            <TextInput
              id="popup-page-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("popups.target.searchPlaceholder")}
              value={query}
            />
          </Field>
          <div
            aria-describedby={
              issueMessage(issues, "popup-target-pages") ? "popup-target-pages-error" : undefined
            }
            aria-invalid={Boolean(issueMessage(issues, "popup-target-pages")) || undefined}
            className={styles.pageChecklist}
            id="popup-target-pages"
            tabIndex={-1}
          >
            {visiblePages.map((page) => (
              <label className={styles.pageOption} key={page.id}>
                <input
                  checked={value.targetPageIds.includes(page.id)}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      targetPageIds: event.target.checked
                        ? [...value.targetPageIds, page.id]
                        : value.targetPageIds.filter((id) => id !== page.id)
                    })
                  }
                  type="checkbox"
                />
                <span>
                  {locale === "ar" ? (
                    <>
                      <span dir="rtl" lang="ar">
                        {page.titleAr}
                      </span>
                      <small dir="ltr" lang="en">
                        {page.titleEn}
                      </small>
                    </>
                  ) : (
                    <>
                      <span dir="ltr" lang="en">
                        {page.titleEn}
                      </span>
                      <small dir="rtl" lang="ar">
                        {page.titleAr}
                      </small>
                    </>
                  )}
                </span>
              </label>
            ))}
            {!visiblePages.length ? <p>{t("popups.target.noResults")}</p> : null}
          </div>
          {issueMessage(issues, "popup-target-pages") ? (
            <p className="field-error" id="popup-target-pages-error">
              {issueMessage(issues, "popup-target-pages")}
            </p>
          ) : null}
        </>
      )}
    </>
  );
}

function issueMessage(issues: readonly PopupEditorIssue[], fieldId: string) {
  return issues.find((issue) => issue.fieldId === fieldId)?.message;
}
