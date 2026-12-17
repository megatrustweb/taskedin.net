"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { LocalizedField, type LocalizedFieldLanguage } from "../../components/localized-field";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupEditorIssue } from "./popup-editor-errors";
import { popupLocalizedErrors } from "./popup-issue-fields";
import {
  addPopupBenefit,
  movePopupBenefit,
  removePopupBenefit,
  updatePopupBenefit,
  type PopupFormState
} from "./popup-editor-state";
import styles from "./popup-editor.module.css";

export function PopupBenefitsEditor({
  issues = [],
  language = "en",
  onChange,
  onLanguageChange = () => undefined,
  value
}: Readonly<{
  issues?: PopupEditorIssue[];
  language?: LocalizedFieldLanguage;
  onChange: (value: PopupFormState) => void;
  onLanguageChange?: (language: LocalizedFieldLanguage) => void;
  value: PopupFormState;
}>) {
  const { locale, number, t } = useOptionalAdminI18n();
  return (
    <section aria-labelledby="popup-benefits-title">
      <div className={styles.actions}>
        <h3 id="popup-benefits-title">{t("popups.benefits.title")}</h3>
        <Button
          disabled={value.benefits.length >= 8}
          onClick={() => onChange(addPopupBenefit(value, benefitId()))}
          type="button"
          variant="secondary"
        >
          <Plus aria-hidden size={17} /> {t("popups.benefits.add")}
        </Button>
      </div>
      <div className={styles.grid}>
        {value.benefits.map((benefit, index) => (
          <article className={styles.benefit} key={benefit.id}>
            <LocalizedField
              errors={popupLocalizedErrors(issues, `popup-benefit-${index}`)}
              id={`popup-benefit-${index}`}
              initialLanguage={locale}
              kind="formattedText"
              label={t("popups.benefits.label", { number: number(index + 1) })}
              language={language}
              onChange={(language, text) =>
                onChange(updatePopupBenefit(value, benefit.id, language, text))
              }
              onLanguageChange={onLanguageChange}
              value={{ ar: benefit.ar, en: benefit.en }}
            />
            <div className={styles.actions}>
              <Button
                disabled={index === 0}
                onClick={() => onChange(movePopupBenefit(value, benefit.id, -1))}
                type="button"
                variant="secondary"
              >
                <ArrowUp aria-hidden size={16} /> {t("popups.benefits.moveUp")}
              </Button>
              <Button
                disabled={index === value.benefits.length - 1}
                onClick={() => onChange(movePopupBenefit(value, benefit.id, 1))}
                type="button"
                variant="secondary"
              >
                <ArrowDown aria-hidden size={16} /> {t("popups.benefits.moveDown")}
              </Button>
              <Button
                onClick={() => onChange(removePopupBenefit(value, benefit.id))}
                type="button"
                variant="danger"
              >
                <Trash2 aria-hidden size={16} /> {t("popups.benefits.remove")}
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function benefitId() {
  return `benefit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
