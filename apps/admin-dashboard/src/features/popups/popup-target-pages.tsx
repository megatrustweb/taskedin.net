"use client";

import type { CmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import type { PopupFormState } from "./popup-editor-state";
import styles from "./popup-editor.module.css";

export function PopupTargetPages({
  onChange,
  pages,
  value
}: Readonly<{
  onChange: (value: PopupFormState) => void;
  pages: CmsDestinationOptions["pages"];
  value: PopupFormState;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale } = i18n;

  return (
    <div className={styles.grid}>
      {pages.map((page) => (
        <label key={page.id}>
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
          />{" "}
          {locale === "ar" ? (
            <>
              <span dir="rtl" lang="ar">
                {page.titleAr}
              </span>{" "}
              / <span dir="ltr">{page.titleEn}</span>
            </>
          ) : (
            <>
              <span dir="ltr">{page.titleEn}</span> /{" "}
              <span dir="rtl" lang="ar">
                {page.titleAr}
              </span>
            </>
          )}{" "}
          — {formatAdminDomainLabel(`status.${page.status}` as AdminDomainLabel, i18n)}
        </label>
      ))}
    </div>
  );
}
