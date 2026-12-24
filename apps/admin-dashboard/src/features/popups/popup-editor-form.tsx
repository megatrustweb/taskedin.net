"use client";

import {
  TextCursorInput,
  ListChecks,
  Images,
  MousePointerClick,
  ClipboardList
} from "lucide-react";
import type { ReactNode } from "react";

import { CtaEditor } from "../../components/cta/cta-editor";
import type { CmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import {
  LocalizedField,
  type LocalizedFieldLanguage,
  type LocalizedFieldValue
} from "../../components/localized-field";
import { PopupMediaPicker } from "./popup-media-picker";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { PopupBenefitsEditor } from "./popup-benefits-editor";
import type { PopupEditorIssue, PopupEditorSection } from "./popup-editor-errors";
import type { PopupFormState } from "./popup-editor-state";
import type { PopupResourceAccess } from "./popup-editor-load";
import { PopupLeadFormFields } from "./popup-lead-form-fields";
import { popupIssueMessage, popupLocalizedErrors } from "./popup-issue-fields";
import styles from "./popup-editor.module.css";

export type PopupInspectorSection = Exclude<PopupEditorSection, "global">;

const tabIcon = {
  content: TextCursorInput,
  benefits: ListChecks,
  media: Images,
  action: MousePointerClick,
  "lead-form": ClipboardList
};
export function PopupEditorForm({
  access,
  disabled,
  issues = [],
  isWorking,
  language,
  onChange,
  onLanguageChange,
  onSectionChange,
  options,
  section,
  value
}: Readonly<{
  access?: PopupResourceAccess;
  disabled: boolean;
  issues?: PopupEditorIssue[];
  isWorking: boolean;
  language: LocalizedFieldLanguage;
  onChange: (value: PopupFormState) => void;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  onSectionChange: (section: PopupInspectorSection) => void;
  options: CmsDestinationOptions;
  section: PopupInspectorSection;
  value: PopupFormState;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const sections: Array<{ id: PopupInspectorSection; label: string }> =
    value.kind === "OFFER"
      ? [
          { id: "content", label: t("popups.form.content") },
          { id: "benefits", label: t("popups.benefits.title") },
          { id: "action", label: t("popups.form.primaryAction") }
        ]
      : [
          { id: "content", label: t("popups.form.content") },
          { id: "lead-form", label: t("popups.form.leadForm") },
          { id: "media", label: t("popups.form.media") }
        ];
  const activeSection = sections.some(({ id }) => id === section) ? section : "content";
  function moveTab(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = locale === "ar" ? -1 : 1;
    const offset: Record<string, number> = {
      ArrowRight: direction,
      ArrowLeft: -direction,
      ArrowDown: 1,
      ArrowUp: -1
    };
    const target =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? sections.length - 1
          : Object.hasOwn(offset, event.key)
            ? (index + offset[event.key] + sections.length) % sections.length
            : null;
    if (target === null) return;
    event.preventDefault();
    const next = sections[target].id;
    onSectionChange(next);
    event.currentTarget
      .closest('[role="tablist"]')
      ?.querySelector<HTMLButtonElement>("#popup-tab-" + next)
      ?.focus();
  }
  const localized =
    (
      field: keyof Pick<
        PopupFormState,
        "headline" | "description" | "dismissLabel" | "closeLabel" | "imageAlt"
      >
    ) =>
    (nextLanguage: LocalizedFieldLanguage, next: string) =>
      onChange({
        ...value,
        [field]: { ...(value[field] as LocalizedFieldValue), [nextLanguage]: next }
      });

  const mediaFields = (
    <>
      {access?.media === false ? (
        <p role="status">{t("popups.access.media")}</p>
      ) : (
        <PopupMediaPicker
          value={value}
          language={language}
          onChange={onChange}
          onLanguageChange={onLanguageChange}
        />
      )}
      <LocalizedField
        errors={popupLocalizedErrors(issues, "popup-image-alt")}
        id="popup-image-alt"
        initialLanguage={locale}
        label={t("popups.form.imageAlt")}
        language={language}
        onChange={localized("imageAlt")}
        onLanguageChange={onLanguageChange}
        value={value.imageAlt}
      />
    </>
  );
  return (
    <div className={styles.editor}>
      <div aria-label={t("popups.form.sections")} className={styles.tabs} role="tablist">
        {sections.map(({ id, label }, index) => {
          const Icon = tabIcon[id];
          const errors = issues.filter(
            (issue) =>
              issue.section === id ||
              (value.kind === "OFFER" && id === "content" && issue.section === "media")
          ).length;
          return (
            <Button
              aria-controls={`popup-panel-${id}`}
              aria-selected={activeSection === id}
              tabIndex={activeSection === id ? 0 : -1}
              onKeyDown={(event) => moveTab(event, index)}
              data-invalid={errors > 0 || undefined}
              className={styles.tab}
              id={`popup-tab-${id}`}
              key={id}
              onClick={() => onSectionChange(id)}
              role="tab"
              type="button"
              variant="secondary"
            >
              <Icon size={16} aria-hidden />
              <span>{label}</span>
              {errors > 0 && <small>{errors}</small>}
            </Button>
          );
        })}
      </div>
      <fieldset className={styles.fields} disabled={disabled || isWorking}>
        {activeSection === "content" ? (
          <EditorPanel id="content" title={t("popups.form.content")}>
            <LocalizedField
              errors={popupLocalizedErrors(issues, "popup-headline")}
              hint={t("popups.form.headlineHint")}
              id="popup-headline"
              rows={2}
              initialLanguage={locale}
              kind="textarea"
              label={t("popups.form.headline")}
              language={language}
              onChange={localized("headline")}
              onLanguageChange={onLanguageChange}
              value={value.headline}
            />
            <LocalizedField
              errors={popupLocalizedErrors(issues, "popup-description")}
              id="popup-description"
              rows={4}
              initialLanguage={locale}
              kind="formattedText"
              label={t("popups.form.description")}
              language={language}
              onChange={localized("description")}
              onLanguageChange={onLanguageChange}
              value={value.description}
            />
            <LocalizedField
              errors={popupLocalizedErrors(issues, "popup-dismiss")}
              id="popup-dismiss"
              initialLanguage={locale}
              label={t("popups.form.dismissLabel")}
              language={language}
              onChange={localized("dismissLabel")}
              onLanguageChange={onLanguageChange}
              value={value.dismissLabel}
            />
            <LocalizedField
              errors={popupLocalizedErrors(issues, "popup-close")}
              id="popup-close"
              initialLanguage={locale}
              label={t("popups.form.closeLabel")}
              language={language}
              onChange={localized("closeLabel")}
              onLanguageChange={onLanguageChange}
              value={value.closeLabel}
            />
            {value.kind === "OFFER" && (
              <>
                <h3>{t("popups.form.media")}</h3>
                {mediaFields}
              </>
            )}
          </EditorPanel>
        ) : null}
        {activeSection === "benefits" && value.kind === "OFFER" ? (
          <EditorPanel id="benefits" title={t("popups.benefits.title")}>
            <PopupBenefitsEditor
              canReadMedia={access?.media !== false}
              issues={issues}
              language={language}
              onChange={onChange}
              onLanguageChange={onLanguageChange}
              value={value}
            />
          </EditorPanel>
        ) : null}
        {activeSection === "lead-form" && value.kind === "CONTACT_FORM" ? (
          <EditorPanel id="lead-form" title={t("popups.form.leadForm")}>
            <PopupLeadFormFields
              issues={issues}
              language={language}
              onChange={onChange}
              onLanguageChange={onLanguageChange}
              value={value}
            />
          </EditorPanel>
        ) : null}
        {activeSection === "media" ? (
          <EditorPanel id="media" title={t("popups.form.media")}>
            {mediaFields}
          </EditorPanel>
        ) : null}
        {activeSection === "action" && value.kind === "OFFER" ? (
          <EditorPanel id="action" title={t("popups.form.primaryAction")}>
            {access?.links === false && value.destination.externalLinkKey ? (
              <p role="status">{t("popups.access.links")}</p>
            ) : (
              <CtaEditor
                allowedKinds={access?.links === false ? ["page", "path"] : undefined}
                allowDirectHttp
                error={popupIssueMessage(issues, "popup-cta-destination")}
                id="popup-cta"
                label={t("popups.form.cta")}
                labelError={popupIssueMessage(issues, "popup-cta-label", language)}
                language={language}
                onChange={(next) =>
                  onChange({
                    ...value,
                    ctaLabel: { ar: next.labelAr, en: next.labelEn },
                    destination: {
                      externalLinkKey: next.externalLinkKey,
                      link: next.link,
                      pageId: next.pageId
                    }
                  })
                }
                onLanguageChange={onLanguageChange}
                options={options}
                value={{
                  ...value.destination,
                  labelAr: value.ctaLabel.ar,
                  labelEn: value.ctaLabel.en
                }}
              />
            )}
            <label className={styles.touchControl}>
              <input
                checked={value.openInNewTab}
                id="popup-cta-new-tab"
                onChange={(event) => onChange({ ...value, openInNewTab: event.target.checked })}
                type="checkbox"
              />{" "}
              {t("popups.form.newTab")}
            </label>
          </EditorPanel>
        ) : null}
      </fieldset>
    </div>
  );
}
function EditorPanel({
  children,
  id,
  title
}: Readonly<{ children: ReactNode; id: PopupInspectorSection; title: string }>) {
  return (
    <section
      aria-labelledby={`popup-tab-${id}`}
      className={styles.panel}
      id={`popup-panel-${id}`}
      role="tabpanel"
    >
      {id !== "benefits" && <h2 id={`popup-${id}-title`}>{title}</h2>}
      {children}
    </section>
  );
}
