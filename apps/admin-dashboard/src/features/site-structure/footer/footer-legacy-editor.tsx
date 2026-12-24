"use client";

import { Plus } from "lucide-react";
import { Button, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  FooterRowActions,
  FooterText,
  footerRowName,
  footerUpdate,
  type FooterEditorContext
} from "./footer-controls";
import { footerEditorRowKey, footerRows, moveFooterRow, newFooterId } from "./footer-state";
import { FooterDestination } from "./footer-destination";
import styles from "../structure.module.css";

export function FooterLegacyEditor({
  context,
  fixedPlacement = false
}: Readonly<{ context: FooterEditorContext; fixedPlacement?: boolean }>) {
  const { t } = useAdminI18n();
  const document = context.documents[context.language];
  const rows = footerRows(document.links);
  return (
    <section className={`panel ${styles.contentPanel}`}>
      {!fixedPlacement ? (
        <Field label={t("structure.placement")}>
          <SelectInput
            value={String(document.placement ?? "navigation")}
            onChange={(event) => footerUpdate(context, ["placement"], event.target.value)}
          >
            <option value="navigation">{t("structure.standard")}</option>
            <option value="policy">{t("structure.policies")}</option>
          </SelectInput>
        </Field>
      ) : null}
      <FooterText
        context={context}
        path={["text"]}
        label={t("structure.text")}
        localized={false}
        multiline
      />
      <div className={styles.rowHeading}>
        <h2>{t("structure.links")}</h2>
        <Button
          type="button"
          variant="secondary"
          disabled={rows.length >= 64}
          onClick={() =>
            footerUpdate(context, ["links"], [...rows, { id: newFooterId(), label: "", url: "" }])
          }
        >
          <Plus aria-hidden size={16} />
          {t("structure.addLink")}
        </Button>
      </div>
      {rows.map((row, index) => (
        <div
          className={`card ${styles.collection}`}
          key={footerEditorRowKey(row)}
          data-history-item={`links:${footerEditorRowKey(row)}`}
        >
          <div className={styles.rowHeading}>
            <strong>{footerRowName(row, context.language, t("structure.newLink"))}</strong>
            <FooterRowActions
              name={footerRowName(row, context.language, t("structure.newLink"))}
              index={index}
              count={rows.length}
              onMove={(direction) =>
                footerUpdate(context, ["links"], moveFooterRow(rows, index, direction))
              }
              onRemove={() =>
                footerUpdate(
                  context,
                  ["links"],
                  rows.filter((_, position) => position !== index)
                )
              }
            />
          </div>
          <FooterText
            context={context}
            path={[
              "links",
              index,
              row[context.language === "ar" ? "labelAr" : "labelEn"] !== undefined ||
              (row.label === undefined && (row.labelAr !== undefined || row.labelEn !== undefined))
                ? context.language === "ar"
                  ? "labelAr"
                  : "labelEn"
                : "label"
            ]}
            label={t("structure.label")}
            localized={false}
          />
          <FooterDestination context={context} row={row} path={["links", index]} />
        </div>
      ))}
    </section>
  );
}
