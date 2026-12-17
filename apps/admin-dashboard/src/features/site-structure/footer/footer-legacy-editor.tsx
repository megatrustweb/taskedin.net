"use client";

import { Plus } from "lucide-react";
import { publicCanonicalUrlSchema, sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";
import { Button, Field, SelectInput, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../lib/types";
import {
  FooterRowActions,
  FooterText,
  footerRowName,
  footerUpdate,
  type FooterEditorContext
} from "./footer-controls";
import { footerEditorRowKey, footerRows, moveFooterRow, newFooterId } from "./footer-state";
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
        <div className={`card ${styles.collection}`} key={footerEditorRowKey(row)}>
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
          <LegacyDestination context={context} row={row} index={index} />
        </div>
      ))}
    </section>
  );
}

function LegacyDestination({
  context,
  row,
  index
}: Readonly<{ context: FooterEditorContext; row: JsonObject; index: number }>) {
  const { t } = useAdminI18n();
  const kind =
    row.navigationItemId !== undefined
      ? "navigation"
      : row.externalLinkKey !== undefined
        ? "external"
        : "path";
  const chooseKind = (next: string) => {
    const copy = { ...row };
    delete copy.navigationItemId;
    delete copy.externalLinkKey;
    delete copy.url;
    delete copy.href;
    copy[
      next === "navigation" ? "navigationItemId" : next === "external" ? "externalLinkKey" : "url"
    ] = "";
    footerUpdate(context, ["links", index], copy);
  };
  return (
    <>
      <Field label={t("structure.linkType")}>
        <SelectInput value={kind} onChange={(event) => chooseKind(event.target.value)}>
          <option value="path">{t("structure.directUrl")}</option>
          <option value="navigation">{t("structure.navigationItem")}</option>
          <option value="external">{t("structure.managedLink")}</option>
        </SelectInput>
      </Field>
      {kind === "navigation" ? (
        <Field label={t("structure.navigationItem")}>
          <SelectInput
            required
            value={String(row.navigationItemId ?? "")}
            onChange={(event) =>
              footerUpdate(context, ["links", index, "navigationItemId"], event.target.value)
            }
          >
            <option value="">{t("structure.choose")}</option>
            {context.navigation.map((item) => (
              <option key={item.id} value={item.id}>
                {context.language === "ar" ? item.labelAr : item.labelEn}
              </option>
            ))}
            {row.navigationItemId &&
            !context.navigation.some((item) => item.id === row.navigationItemId) ? (
              <option value={String(row.navigationItemId)}>{String(row.navigationItemId)}</option>
            ) : null}
          </SelectInput>
        </Field>
      ) : kind === "external" ? (
        <Field label={t("structure.managedLink")}>
          <SelectInput
            required
            value={String(row.externalLinkKey ?? "")}
            onChange={(event) =>
              footerUpdate(context, ["links", index, "externalLinkKey"], event.target.value)
            }
          >
            <option value="">{t("structure.choose")}</option>
            {context.links.map((item) => (
              <option key={item.id} value={item.key}>
                {(context.language === "ar" ? item.labelAr : item.labelEn) || item.key}
              </option>
            ))}
            {row.externalLinkKey &&
            !context.links.some((item) => item.key === row.externalLinkKey) ? (
              <option value={String(row.externalLinkKey)}>{String(row.externalLinkKey)}</option>
            ) : null}
          </SelectInput>
        </Field>
      ) : (
        <Field label={t("structure.url")}>
          <TextInput
            required
            dir="ltr"
            aria-invalid={!publicCanonicalUrlSchema.safeParse(row.url ?? row.href).success}
            value={String(row.url ?? row.href ?? "")}
            maxLength={2048}
            onChange={(event) =>
              footerUpdate(
                context,
                [
                  "links",
                  index,
                  row.url !== undefined ? "url" : row.href !== undefined ? "href" : "url"
                ],
                event.target.value
              )
            }
          />
        </Field>
      )}
      {kind === "path" && sanitizePublicHttpUrl(row.url ?? row.href) && (
        <label className={`row ${styles.checkboxLabel}`}>
          <input
            className="admin-table-checkbox"
            type="checkbox"
            checked={row.openInNewTab === true}
            onChange={(event) =>
              footerUpdate(context, ["links", index, "openInNewTab"], event.target.checked)
            }
          />
          {t("structure.openInNewTab")}
        </label>
      )}
    </>
  );
}
