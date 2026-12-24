import { useContext, useId } from "react";
import { isSectionMediaText } from "@taskedin/shared-types-validation";
import { SectionImages } from "../../features/page-builder/composition-editor/localized-image-control";
import {
  selectedText,
  type SectionMediaFile
} from "../../features/page-builder/composition-editor/section-media-text";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

import { LocalizedField } from "../localized-field";
import styles from "./section-media-fields.module.css";

export function SectionMediaFields({ file }: Readonly<{ file: SectionMediaFile }>) {
  const section = useContext(SectionImages);
  const id = useId();
  const { t } = useAdminI18n();
  if (!section) return null;
  const entries = section.config.mediaText;
  const text =
    (isSectionMediaText(entries) && entries.find((row) => row.id === file.id)) ||
    selectedText(file);
  return (
    <details className={styles.panel}>
      <summary>{t("widgets.media.sectionText")}</summary>
      <small>{t("widgets.media.sectionHint")}</small>
      {(["altText", "caption"] as const).map((field) => (
        <LocalizedField
          key={field}
          id={id + "-" + field}
          kind="textarea"
          rows={2}
          label={t(field === "altText" ? "media.metadata.altText" : "media.metadata.caption")}
          maxLength={field === "altText" ? 500 : 1000}
          value={{ ar: text[`${field}Ar`], en: text[`${field}En`] }}
          onChange={(code, content) =>
            section.updateText({ ...text, [field + (code === "ar" ? "Ar" : "En")]: content })
          }
        />
      ))}
    </details>
  );
}
