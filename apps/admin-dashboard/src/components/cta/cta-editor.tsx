"use client";

import { useState } from "react";
import { Eraser } from "lucide-react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField, type LocalizedFieldLanguage } from "../localized-field";
import { CmsDestinationPicker, type CmsDestinationKind } from "./cms-destination-picker";
import type { CtaFieldBindings } from "./destination-picker-state";
import type { CmsDestinationOptions } from "./use-cms-destination-options";

export type CtaEditorValue = CtaFieldBindings & {
  labelAr: string;
  labelEn: string;
};

export function CtaEditor({
  allowDirectHttp = false,
  allowedKinds,
  error,
  id,
  isLoading,
  label,
  labelError,
  language,
  onChange,
  onLanguageChange,
  options,
  value
}: Readonly<{
  error?: string | null;
  allowDirectHttp?: boolean;
  allowedKinds?: readonly CmsDestinationKind[];
  id: string;
  isLoading?: boolean;
  label: string;
  labelError?: string;
  language?: LocalizedFieldLanguage;
  onChange: (value: CtaEditorValue) => void;
  onLanguageChange?: (language: LocalizedFieldLanguage) => void;
  options: CmsDestinationOptions;
  value: CtaEditorValue;
}>) {
  const { t } = useOptionalAdminI18n();
  const [reset, setReset] = useState(0);
  const incompleteDestinationError =
    !error &&
    (value.labelAr.trim() || value.labelEn.trim()) &&
    !value.pageId.trim() &&
    !value.link.trim() &&
    !value.externalLinkKey.trim()
      ? t("common.cta.incomplete")
      : error;

  return (
    <section aria-label={t("common.cta.editor", { label })} className="cta-editor">
      <button
        type="button"
        className="cta-editor__clear"
        aria-label={t("common.cta.clearAll", { label })}
        title={t("common.cta.clearAll", { label })}
        onClick={() => {
          onChange({ labelAr: "", labelEn: "", link: "", pageId: "", externalLinkKey: "" });
          setReset((n) => n + 1);
        }}
      >
        <Eraser aria-hidden size={14} />
        {t("common.actions.clear")}
      </button>
      <LocalizedField
        error={labelError}
        id={`${id}-label`}
        label={t("common.cta.label", { label })}
        language={language}
        onChange={(language, nextLabel) =>
          onChange({
            ...value,
            [language === "ar" ? "labelAr" : "labelEn"]: nextLabel
          })
        }
        onLanguageChange={onLanguageChange}
        value={{ ar: value.labelAr, en: value.labelEn }}
      />
      <CmsDestinationPicker
        key={reset}
        hideClear
        actionLabel={{ ar: value.labelAr, en: value.labelEn }}
        allowDirectHttp={allowDirectHttp}
        allowedKinds={allowedKinds}
        error={incompleteDestinationError}
        id={`${id}-destination`}
        isLoading={isLoading}
        label={t("common.cta.destination", { label })}
        onChange={(destination) => onChange({ ...value, ...destination })}
        options={options}
        value={value}
      />
    </section>
  );
}
