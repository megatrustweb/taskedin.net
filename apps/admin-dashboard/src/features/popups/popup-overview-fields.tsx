"use client";

import { LocalizedField, type LocalizedFieldLanguage } from "../../components/localized-field";
import { Field, SelectInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupEditorIssue } from "./popup-editor-errors";
import { popupLocalizedErrors } from "./popup-issue-fields";
import type { PopupFormState } from "./popup-editor-state";
import { switchPopupKind } from "./popup-kind-switch";
import styles from "./popup-editor.module.css";

export function PopupOverviewFields({
  issues = [],
  language,
  onChange,
  onLanguageChange,
  persisted,
  value
}: Readonly<{
  onChange: (value: PopupFormState) => void;
  issues?: PopupEditorIssue[];
  language: LocalizedFieldLanguage;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  persisted: boolean;
  value: PopupFormState;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  return (
    <>
      {persisted ? (
        <Field label={t("popups.overview.kind")}>
          <div className={styles.readOnlyValue} id="popup-type" tabIndex={-1}>
            {t(
              value.kind === "OFFER"
                ? "popups.kind.offerCampaign"
                : "popups.kind.contactFormCampaign"
            )}
            <small>{t("popups.overview.kindLocked")}</small>
          </div>
        </Field>
      ) : (
        <Field
          htmlFor="popup-type"
          hint={t("popups.overview.kindHint")}
          label={t("popups.overview.kind")}
        >
          <SelectInput
            id="popup-type"
            onChange={(event) =>
              onChange(switchPopupKind(value, event.target.value as PopupFormState["kind"]))
            }
            value={value.kind}
          >
            <option value="OFFER">{t("popups.kind.offerCampaign")}</option>
            <option value="CONTACT_FORM">{t("popups.kind.contactFormCampaign")}</option>
          </SelectInput>
        </Field>
      )}
      <LocalizedField
        errors={popupLocalizedErrors(issues, "popup-name")}
        hint={t("popups.overview.internalNameHint")}
        id="popup-name"
        initialLanguage={locale}
        label={t("popups.form.internalName")}
        language={language}
        onChange={(language, next) =>
          onChange({ ...value, name: { ...value.name, [language]: next } })
        }
        onLanguageChange={onLanguageChange}
        value={value.name}
      />
    </>
  );
}
