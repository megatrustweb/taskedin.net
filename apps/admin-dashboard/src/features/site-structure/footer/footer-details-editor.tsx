"use client";

import { Plus } from "lucide-react";
import { MediaPicker } from "../../../components/media/media-picker";
import { Button, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../../i18n/domain-labels";
import {
  FooterText,
  FooterRowActions,
  footerRowName,
  footerUpdate,
  type FooterEditorContext
} from "./footer-controls";
import { footerEditorRowKey, footerRows, moveFooterRow, newFooterId } from "./footer-state";
import styles from "../structure.module.css";

export function FooterContactsEditor({ context }: Readonly<{ context: FooterEditorContext }>) {
  const { t } = useAdminI18n();
  const rows = footerRows(context.documents[context.language].contactValues);
  return (
    <section className={`panel ${styles.contentPanel}`}>
      <div className={styles.rowHeading}>
        <h2>{t("structure.contacts")}</h2>
        <Button
          type="button"
          variant="secondary"
          disabled={rows.length >= 12}
          onClick={() =>
            footerUpdate(
              context,
              ["contactValues"],
              [...rows, { id: newFooterId(), label: { ar: "", en: "" }, value: { ar: "", en: "" } }]
            )
          }
        >
          <Plus aria-hidden size={16} />
          {t("structure.addContact")}
        </Button>
      </div>
      {rows.map((row, index) => (
        <div className={`card ${styles.collection}`} key={footerEditorRowKey(row)}>
          <div className={styles.rowHeading}>
            <strong>{footerRowName(row, context.language, t("structure.contactLabel"))}</strong>
            <FooterRowActions
              name={footerRowName(row, context.language, t("structure.contactLabel"))}
              index={index}
              count={rows.length}
              onMove={(direction) =>
                footerUpdate(context, ["contactValues"], moveFooterRow(rows, index, direction))
              }
              onRemove={() =>
                footerUpdate(
                  context,
                  ["contactValues"],
                  rows.filter((_, position) => position !== index)
                )
              }
            />
          </div>
          <FooterText
            context={context}
            path={["contactValues", index, "label"]}
            label={t("structure.contactLabel")}
          />
          <FooterText
            context={context}
            path={["contactValues", index, "value"]}
            label={t("structure.contactValue")}
          />
        </div>
      ))}
    </section>
  );
}

export function FooterExternalEditor({
  context,
  kind
}: Readonly<{ context: FooterEditorContext; kind: "socialLinks" | "platformLinks" }>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const rows = footerRows(context.documents[context.language][kind]);
  return (
    <section className={`panel ${styles.contentPanel}`}>
      <div className={styles.rowHeading}>
        <h2>{t(kind === "socialLinks" ? "structure.socials" : "structure.platforms")}</h2>
        <Button
          type="button"
          variant="secondary"
          disabled={rows.length >= 12}
          onClick={() =>
            footerUpdate(
              context,
              [kind],
              [...rows, { id: newFooterId(), label: { ar: "", en: "" }, externalLinkKey: "" }]
            )
          }
        >
          <Plus aria-hidden size={16} />
          {t("structure.addExternal")}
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
                footerUpdate(context, [kind], moveFooterRow(rows, index, direction))
              }
              onRemove={() =>
                footerUpdate(
                  context,
                  [kind],
                  rows.filter((_, position) => position !== index)
                )
              }
            />
          </div>
          <FooterText
            context={context}
            path={[kind, index, "label"]}
            label={t("structure.label")}
          />
          <Field label={t("structure.managedLink")}>
            <SelectInput
              required
              value={String(row.externalLinkKey ?? "")}
              onChange={(event) =>
                footerUpdate(context, [kind, index, "externalLinkKey"], event.target.value)
              }
            >
              <option value="">{t("structure.choose")}</option>
              {context.links.map((link) => (
                <option key={link.id} value={link.key}>
                  {(context.language === "ar" ? link.labelAr : link.labelEn) || link.key} ·{" "}
                  {formatAdminDomainLabel(`status.${link.status}`, i18n)}
                </option>
              ))}
              {row.externalLinkKey &&
              !context.links.some((link) => link.key === row.externalLinkKey) ? (
                <option value={String(row.externalLinkKey)}>{String(row.externalLinkKey)}</option>
              ) : null}
            </SelectInput>
          </Field>
          {kind === "platformLinks" &&
          (row.externalLinkKey === "app_store" || row.externalLinkKey === "google_play") ? (
            <small className="muted">{t("structure.footer.storeBadge")}</small>
          ) : context.canReadMedia ? (
            <MediaPicker
              label={t("structure.icon")}
              onSelectMedia={context.onSelectMedia}
              value={typeof row.iconMediaId === "string" ? row.iconMediaId : ""}
              allowedCategories={["IMAGE", "ICON", "LOGO"]}
              onChange={(id) =>
                footerUpdate(context, [kind, index, "iconMediaId"], id || undefined)
              }
            />
          ) : null}
        </div>
      ))}
    </section>
  );
}

export function FooterProfileEditor({ context }: Readonly<{ context: FooterEditorContext }>) {
  const { t } = useAdminI18n();
  const profile = context.documents[context.language].companyProfile;
  const object = profile && typeof profile === "object" && !Array.isArray(profile) ? profile : null;
  return (
    <section className={`panel ${styles.contentPanel}`}>
      <h2>{t("structure.profile")}</h2>
      <label className={`row ${styles.checkboxLabel}`}>
        <input
          className="admin-table-checkbox"
          type="checkbox"
          checked={Boolean(object)}
          onChange={(event) =>
            footerUpdate(
              context,
              ["companyProfile"],
              event.target.checked ? { label: { ar: "", en: "" }, mediaId: "" } : undefined
            )
          }
        />
        {t("structure.enableProfile")}
      </label>
      {object ? (
        <>
          <FooterText
            context={context}
            path={["companyProfile", "label"]}
            label={t("structure.profileLabel")}
          />
          {context.canReadMedia ? (
            <MediaPicker
              label={t("structure.profileFile")}
              onSelectMedia={context.onSelectMedia}
              value={typeof object.mediaId === "string" ? object.mediaId : ""}
              allowedCategories={["PDF", "COMPANY_PROFILE"]}
              onChange={(id) => footerUpdate(context, ["companyProfile", "mediaId"], id)}
            />
          ) : (
            <p className="notice">{t("structure.mediaRestricted")}</p>
          )}
        </>
      ) : null}
    </section>
  );
}
