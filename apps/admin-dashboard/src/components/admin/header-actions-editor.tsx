"use client";

import {
  defaultHeaderButtonStyle,
  defaultPublicHeaderConfig
} from "@taskedin/shared-types-validation";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { addHeaderAction, type PublicHeaderAction } from "../../lib/branding-header-config";
import { CtaEditor, type CtaEditorValue } from "../cta/cta-editor";
import type { CmsDestinationOptions } from "../cta/use-cms-destination-options";
import { Field, SelectInput } from "../ui";
import { ButtonStylePicker } from "../widgets/button-style-editor";
import { SortableItemCards } from "../widgets/sortable-item-cards";
import styles from "./header-actions-editor.module.css";

function replaceDestination(action: PublicHeaderAction, value: CtaEditorValue): PublicHeaderAction {
  const { id, emphasis, buttonStyle, visibility } = action;
  return {
    id,
    emphasis,
    visibility,
    ...(buttonStyle ? { buttonStyle } : {}),
    label: { ar: value.labelAr, en: value.labelEn },
    ...(value.pageId ? { pageId: value.pageId } : {}),
    ...(value.link ? { link: value.link } : {}),
    ...(value.externalLinkKey ? { externalLinkKey: value.externalLinkKey } : {})
  };
}

export function HeaderActionsEditor({
  actions,
  error,
  isLoading,
  language,
  setLanguage,
  onChange,
  options
}: Readonly<{
  actions: readonly PublicHeaderAction[];
  error?: string | null;
  isLoading?: boolean;
  language?: "ar" | "en";
  setLanguage?: (language: "ar" | "en") => void;
  onChange: (actions: PublicHeaderAction[]) => void;
  options: CmsDestinationOptions;
}>) {
  const { locale, t, number } = useAdminI18n();
  return (
    <SortableItemCards<PublicHeaderAction>
      items={[...actions]}
      commit={onChange}
      maximum={6}
      create={() => addHeaderAction(defaultPublicHeaderConfig).actions[0]!}
      labels={{
        ariaLabel: t("settings.header.title"),
        title: t("settings.header.heading"),
        description: t("structure.shell.actionHint"),
        item: t("structure.shell.action"),
        add: t("settings.header.addLabel"),
        empty: t("settings.header.empty")
      }}
      titleFor={(action) => action.label[language ?? locale] || action.label.en || action.label.ar}
    >
      {(action, index) => {
        const label = t("settings.header.action", { number: number(index + 1) });
        const update = (next: PublicHeaderAction) =>
          onChange(actions.map((current) => (current.id === next.id ? next : current)));
        const { buttonStyle, ...base } = action;
        return (
          <div className={styles.fields}>
            <CtaEditor
              error={error}
              id={action.id}
              isLoading={isLoading}
              label={label}
              language={language}
              onLanguageChange={setLanguage}
              onChange={(value) => update(replaceDestination(action, value))}
              options={options}
              value={{
                externalLinkKey: action.externalLinkKey ?? "",
                labelAr: action.label.ar,
                labelEn: action.label.en,
                link: action.link ?? "",
                pageId: action.pageId ?? ""
              }}
            />
            <Field label={t("settings.header.emphasis")}>
              <SelectInput
                aria-label={t("settings.header.emphasisLabel", { id: label })}
                onChange={(event) =>
                  update({
                    ...action,
                    emphasis: event.target.value as PublicHeaderAction["emphasis"]
                  })
                }
                value={action.emphasis}
              >
                <option value="primary">{t("settings.header.emphasis.primary")}</option>
                <option value="secondary">{t("settings.header.emphasis.secondary")}</option>
                <option value="text">{t("settings.header.emphasis.text")}</option>
              </SelectInput>
            </Field>
            <ButtonStylePicker
              label={t("structure.shell.actionDesign")}
              slot={`header:${action.id}`}
              inherited={defaultHeaderButtonStyle(action.emphasis)}
              selected={buttonStyle}
              resetLabel={t("structure.shell.actionDefault")}
              onSelect={(style) => update(style ? { ...action, buttonStyle: style } : base)}
            />
            <fieldset className={styles.visibility}>
              <legend>{t("settings.header.visibility")}</legend>
              {(["ar", "en"] as const).map((lang) => (
                <label key={lang}>
                  <input
                    className="admin-table-checkbox"
                    aria-label={t(
                      lang === "ar" ? "settings.header.visibleAr" : "settings.header.visibleEn",
                      { id: label }
                    )}
                    checked={action.visibility[lang]}
                    onChange={(event) =>
                      update({
                        ...action,
                        visibility: { ...action.visibility, [lang]: event.target.checked }
                      })
                    }
                    type="checkbox"
                  />
                  {t(lang === "ar" ? "settings.header.arabic" : "settings.header.english")}
                </label>
              ))}
            </fieldset>
          </div>
        );
      }}
    </SortableItemCards>
  );
}
