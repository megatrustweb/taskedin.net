"use client";

import { LocalizedLanguageSelect } from "../../../components/localized-field";
import { useRef } from "react";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { FooterText, type FooterEditorContext } from "./footer-controls";
import { footerFormat } from "./footer-state";
import { FooterGroupsEditor } from "./footer-groups-editor";
import {
  FooterContactsEditor,
  FooterExternalEditor,
  FooterProfileEditor
} from "./footer-details-editor";
import { FooterLegacyEditor } from "./footer-legacy-editor";
import styles from "../structure.module.css";

export function FooterContentEditor({ context }: Readonly<{ context: FooterEditorContext }>) {
  const { t } = useAdminI18n();
  const formats = useRef({
    ar: footerFormat(context.documents.ar),
    en: footerFormat(context.documents.en)
  });
  const format = formats.current[context.language];
  return (
    <div className={styles.collection}>
      <section className={`panel ${styles.contentPanel}`}>
        <div className={styles.rowHeading}>
          <h2>{t("structure.content")}</h2>
          <LocalizedLanguageSelect
            language={context.language}
            label={t("structure.contentLanguage")}
            onChange={context.onLanguageChange}
          />
        </div>
        <p className="muted">{t("structure.independent")}</p>
        {format === "structured" ? (
          <FooterText
            context={context}
            path={["brandDescription"]}
            label={t("structure.brandDescription")}
            multiline
          />
        ) : null}
      </section>
      {format === "structured" ? (
        <>
          <FooterGroupsEditor context={context} kind="navigationGroups" />
          <FooterGroupsEditor context={context} kind="policyGroups" />
          <FooterContactsEditor context={context} />
          <FooterExternalEditor context={context} kind="socialLinks" />
          <FooterExternalEditor context={context} kind="platformLinks" />
          <FooterProfileEditor context={context} />
        </>
      ) : format === "legacy" ? (
        <FooterLegacyEditor context={context} />
      ) : (
        <p className="notice">{t("structure.retained")}</p>
      )}
    </div>
  );
}
