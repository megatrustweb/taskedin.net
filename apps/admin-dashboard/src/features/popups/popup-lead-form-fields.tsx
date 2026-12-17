"use client";

import type { PopupLeadFormLabels } from "@taskedin/shared-types-validation";

import { LocalizedField, type LocalizedFieldLanguage } from "../../components/localized-field";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { PopupEditorIssue } from "./popup-editor-errors";
import { popupLocalizedErrors } from "./popup-issue-fields";
import type { PopupFormState } from "./popup-editor-state";
import styles from "./popup-editor.module.css";

type LeadLabelKey = Exclude<keyof PopupLeadFormLabels, "version">;

const labelGroups: Array<{ heading: AdminMessageKey; keys: LeadLabelKey[] }> = [
  {
    heading: "popups.lead.group.identity",
    keys: [
      "firstName",
      "firstNamePlaceholder",
      "lastName",
      "lastNamePlaceholder",
      "phone",
      "phonePlaceholder",
      "email",
      "emailPlaceholder",
      "companyName",
      "companyNamePlaceholder",
      "role",
      "rolePlaceholder",
      "required"
    ]
  },
  {
    heading: "popups.lead.group.feedback",
    keys: [
      "submit",
      "submitting",
      "successTitle",
      "successDescription",
      "errorTitle",
      "errorDescription"
    ]
  }
];

const labelKeys = {
  companyName: "popups.lead.label.companyName",
  companyNamePlaceholder: "popups.lead.label.companyNamePlaceholder",
  email: "popups.lead.label.email",
  emailPlaceholder: "popups.lead.label.emailPlaceholder",
  errorDescription: "popups.lead.label.errorDescription",
  errorTitle: "popups.lead.label.errorTitle",
  firstName: "popups.lead.label.firstName",
  firstNamePlaceholder: "popups.lead.label.firstNamePlaceholder",
  lastName: "popups.lead.label.lastName",
  lastNamePlaceholder: "popups.lead.label.lastNamePlaceholder",
  phone: "popups.lead.label.phone",
  phonePlaceholder: "popups.lead.label.phonePlaceholder",
  required: "popups.lead.label.required",
  role: "popups.lead.label.role",
  rolePlaceholder: "popups.lead.label.rolePlaceholder",
  submit: "popups.lead.label.submit",
  submitting: "popups.lead.label.submitting",
  successDescription: "popups.lead.label.successDescription",
  successTitle: "popups.lead.label.successTitle"
} as const satisfies Record<LeadLabelKey, AdminMessageKey>;

export function PopupLeadFormFields({
  issues = [],
  language,
  onChange,
  onLanguageChange,
  value
}: Readonly<{
  onChange: (value: PopupFormState) => void;
  issues?: PopupEditorIssue[];
  language: LocalizedFieldLanguage;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  value: PopupFormState;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  return labelGroups.map((group) => (
    <section className={styles.group} key={group.heading}>
      <h3>{t(group.heading)}</h3>
      {group.keys.map((key) => (
        <LocalizedField
          errors={popupLocalizedErrors(issues, `popup-lead-${key}`)}
          id={`popup-lead-${key}`}
          initialLanguage={locale}
          key={key}
          label={t(labelKeys[key])}
          language={language}
          onChange={(language, next) =>
            onChange({
              ...value,
              contactLabels: {
                ...value.contactLabels,
                [key]: { ...value.contactLabels[key], [language]: next }
              }
            })
          }
          onLanguageChange={onLanguageChange}
          value={value.contactLabels[key]}
        />
      ))}
    </section>
  ));
}
