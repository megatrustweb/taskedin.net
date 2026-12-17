"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { Button, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../lib/types";
import {
  FooterRowActions,
  FooterText,
  footerRowName,
  footerUpdate,
  type FooterEditorContext
} from "./footer-controls";
import {
  footerEditorRowKey,
  footerRows,
  moveFooterRow,
  newFooterId,
  readFooterPath,
  type FooterPath
} from "./footer-state";
import styles from "../structure.module.css";

export function FooterGroupsEditor({
  context,
  kind
}: Readonly<{ context: FooterEditorContext; kind: "navigationGroups" | "policyGroups" }>) {
  const { t } = useAdminI18n();
  const groups = footerRows(context.documents[context.language][kind]);
  const [openGroups, setOpenGroups] = useState(
    () => new Set(groups[0] ? [footerEditorRowKey(groups[0])] : [])
  );
  return (
    <section className={`panel ${styles.contentPanel}`}>
      <div className={styles.rowHeading}>
        <h2>
          {t(kind === "navigationGroups" ? "structure.navigationGroups" : "structure.policyGroups")}
        </h2>
        <Button
          type="button"
          variant="secondary"
          disabled={groups.length >= (kind === "navigationGroups" ? 8 : 4)}
          onClick={() => {
            const id = newFooterId();
            setOpenGroups((current) => new Set([...current, id]));
            footerUpdate(
              context,
              [kind],
              [...groups, { id, title: { ar: "", en: "" }, items: [] }]
            );
          }}
        >
          <Plus aria-hidden size={16} />
          {t("structure.addGroup")}
        </Button>
      </div>
      {groups.map((group, index) => (
        <details
          className="card page-form-section"
          key={footerEditorRowKey(group)}
          open={openGroups.has(footerEditorRowKey(group))}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            const id = footerEditorRowKey(group);
            setOpenGroups((current) => {
              if (current.has(id) === open) return current;
              const next = new Set(current);
              if (open) next.add(id);
              else next.delete(id);
              return next;
            });
          }}
        >
          <summary className="page-form-section__heading">
            <strong>{footerRowName(group, context.language, t("structure.newGroup"))}</strong>
            <ChevronDown aria-hidden size={19} />
          </summary>
          <div className={`page-form-section__body ${styles.collection}`}>
            <div className={styles.rowHeading}>
              <strong className="sr-only">
                {footerRowName(group, context.language, t("structure.newGroup"))}
              </strong>
              <FooterRowActions
                name={footerRowName(group, context.language, t("structure.newGroup"))}
                index={index}
                count={groups.length}
                onMove={(direction) =>
                  footerUpdate(context, [kind], moveFooterRow(groups, index, direction))
                }
                onRemove={() =>
                  footerUpdate(
                    context,
                    [kind],
                    groups.filter((_, position) => position !== index)
                  )
                }
              />
            </div>
            <FooterText
              context={context}
              path={[kind, index, "title"]}
              label={t("structure.groupTitle")}
            />
            <FooterNavigationRows context={context} path={[kind, index, "items"]} />
          </div>
        </details>
      ))}
    </section>
  );
}

function FooterNavigationRows({
  context,
  path
}: Readonly<{ context: FooterEditorContext; path: FooterPath }>) {
  const { t } = useAdminI18n();
  const rows = footerRows(readFooterPath(context.documents[context.language], path));
  const update = (next: JsonObject[]) => footerUpdate(context, path, next);
  return (
    <div className={styles.collection}>
      {rows.map((row, index) => (
        <div className={`card ${styles.collection}`} key={footerEditorRowKey(row)}>
          <div className={styles.rowHeading}>
            <strong>{footerRowName(row, context.language, t("structure.newLink"))}</strong>
            <FooterRowActions
              name={footerRowName(row, context.language, t("structure.newLink"))}
              index={index}
              count={rows.length}
              onMove={(direction) => update(moveFooterRow(rows, index, direction))}
              onRemove={() => update(rows.filter((_, position) => position !== index))}
            />
          </div>
          <FooterText
            context={context}
            path={[...path, index, "label"]}
            label={t("structure.label")}
          />
          <Field label={t("structure.navigationItem")}>
            <SelectInput
              required
              value={String(row.navigationItemId ?? "")}
              onChange={(event) =>
                footerUpdate(context, [...path, index, "navigationItemId"], event.target.value)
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
                <option value={String(row.navigationItemId)}>
                  {t("structure.navigationItem")}
                </option>
              ) : null}
            </SelectInput>
          </Field>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={rows.length >= 24}
        onClick={() =>
          update([...rows, { id: newFooterId(), label: { ar: "", en: "" }, navigationItemId: "" }])
        }
      >
        <Plus aria-hidden size={16} />
        {t("structure.addLink")}
      </Button>
    </div>
  );
}
