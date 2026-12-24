import { useContext, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  LocalizedField,
  type LocalizedFieldLanguage
} from "../../../../components/localized-field";
import { useFieldLanguage } from "../../../../components/preview-field-language";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import type { WidgetEditorProps } from "../types";
import { issueMessage } from "../issue-fields";
import { managedTextInputHintForField } from "../field-helpers";
import { ArticleSource } from "./article-source";
import { ArticleCover } from "./article-image";
import styles from "./article-editor.module.css";

type Props = Pick<WidgetEditorProps, "issues" | "value" | "onChange">;
type Override = "titleOverride" | "descriptionOverride";

function HeaderText({ field, value, issues = [], onChange }: Props & { field: Override }) {
  const i18n = useAdminI18n();
  const { t, locale } = i18n;
  const [language, setLanguage] = useFieldLanguage(locale);
  const [clearing, setClearing] = useState<LocalizedFieldLanguage | null>(null);
  const source = useContext(ArticleSource);
  const title = field === "titleOverride";
  const defaults = title
    ? { ar: source?.titleAr, en: source?.titleEn }
    : { ar: source?.blogPost?.excerptAr, en: source?.blogPost?.excerptEn };
  const fields = { ar: "contentAr", en: "contentEn" } as const;
  const text = (code: LocalizedFieldLanguage) => String(value[fields[code]][field] ?? "");
  const display = (code: LocalizedFieldLanguage) =>
    text(code) || (clearing === code ? "" : defaults[code]) || "";
  const label = t(title ? "widgets.field.titleOverride" : "widgets.field.descriptionOverride");
  const kind = title ? "textarea" : "formattedText";
  function update(code: LocalizedFieldLanguage, next: string) {
    const key = fields[code];
    const content = { ...value[key] };
    if (next) content[field] = next;
    else delete content[field];
    onChange({ ...value, [key]: content });
  }
  return (
    <div
      className={styles.headerField}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setClearing(null);
      }}
    >
      <LocalizedField
        language={language}
        onLanguageChange={(code) => {
          setClearing(null);
          setLanguage(code);
        }}
        label={label}
        id={"widget-" + field}
        kind={kind}
        maxLength={title ? 500 : 5000}
        rows={title ? 2 : 4}
        value={{ ar: display("ar"), en: display("en") }}
        errors={{
          ar: issueMessage(issues, "contentAr." + field),
          en: issueMessage(issues, "contentEn." + field)
        }}
        hint={managedTextInputHintForField(title ? "title" : "description", kind, i18n)}
        onChange={(code, next) => {
          setClearing(next ? null : code);
          update(code, next);
        }}
      />
      {defaults[language] &&
        (text(language) ? (
          <button
            type="button"
            className={styles.share}
            aria-label={label + " — " + t("widgets.article.useOriginal")}
            onClick={() => {
              setClearing(null);
              update(language, "");
            }}
          >
            <RotateCcw aria-hidden size={14} /> {t("widgets.article.useOriginal")}
          </button>
        ) : (
          <small className={styles.source}>{t("widgets.article.fromArticle")}</small>
        ))}
    </div>
  );
}

export function ArticleHeaderFields(props: Props) {
  const { t } = useAdminI18n();
  const source = useContext(ArticleSource);
  return (
    <>
      <HeaderText {...props} field="titleOverride" />
      <HeaderText {...props} field="descriptionOverride" />
      <div className={styles.headerField}>
        <ArticleCover
          {...props}
          configKey="mediaId"
          label={t("widgets.article.cover")}
          fallback={source?.blogPost?.coverMediaId ?? undefined}
        />
      </div>
    </>
  );
}
