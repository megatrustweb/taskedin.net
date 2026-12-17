"use client";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { Field } from "../../components/ui";
import styles from "./structure.module.css";

export type StructureKind = "navigation" | "footer";

export function isStructureConflict(error: unknown) {
  return error instanceof ApiClientError && error.status === 409;
}

export function StructureVisibility({
  value,
  onChange
}: Readonly<{
  value: { visibleInAr: boolean; visibleInEn: boolean };
  onChange: (value: { visibleInAr: boolean; visibleInEn: boolean }) => void;
}>) {
  const { t } = useAdminI18n();
  return (
    <Field label={t("structure.visibility")}>
      <div className="row">
        {(["ar", "en"] as const).map((language) => (
          <label className={`row ${styles.checkboxLabel}`} key={language}>
            <input
              className="admin-table-checkbox"
              type="checkbox"
              checked={value[language === "ar" ? "visibleInAr" : "visibleInEn"]}
              onChange={(event) =>
                onChange({
                  ...value,
                  [language === "ar" ? "visibleInAr" : "visibleInEn"]: event.target.checked
                })
              }
            />
            {t(language === "ar" ? "structure.visibleAr" : "structure.visibleEn")}
          </label>
        ))}
      </div>
    </Field>
  );
}
