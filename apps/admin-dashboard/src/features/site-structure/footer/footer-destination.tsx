"use client";

import { publicCanonicalUrlSchema, sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";
import { Link2, ListTree, PencilLine } from "lucide-react";
import { SearchableSelect, type SearchOption } from "../../../components/searchable-select";
import { Field, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../lib/types";
import { footerUpdate, type FooterEditorContext } from "./footer-controls";
import type { FooterPath } from "./footer-state";
import shared from "../structure.module.css";
import styles from "./footer-destination.module.css";

const sources = [
  { key: "navigationItemId", label: "structure.destination.navigation", Icon: ListTree },
  { key: "externalLinkKey", label: "structure.destination.managed", Icon: Link2 },
  { key: "url", label: "structure.destination.manual", Icon: PencilLine }
] as const;

type Source = (typeof sources)[number]["key"];

export function switchFooterDestination(row: JsonObject, source: Source) {
  const updated = { ...row };
  for (const { key } of sources) delete updated[key];
  delete updated.href;
  delete updated.openInNewTab;
  updated[source] = "";
  return updated;
}

function destinationOptions(
  context: FooterEditorContext,
  source: Exclude<Source, "url">,
  hidden: string
): SearchOption[] {
  const { language, navigation, links } = context;
  const arabic = language === "ar";
  const records = source === "navigationItemId" ? navigation : links;
  return records.map((item) => {
    const value = "key" in item ? item.key : item.id;
    const label = arabic ? item.labelAr : item.labelEn;
    const other = arabic ? item.labelEn : item.labelAr;
    const parent =
      "parentId" in item && item.parentId
        ? navigation.find((candidate) => candidate.id === item.parentId)
        : null;
    const visible =
      (arabic ? item.visibleInAr : item.visibleInEn) &&
      (!("status" in item) || item.status === "ACTIVE");
    return {
      value,
      label: label || other || value,
      keywords: [item.url, parent?.labelAr, parent?.labelEn].join(" "),
      ...(other && other !== label && { detail: other }),
      ...(!visible && { badge: hidden, disabled: true })
    };
  });
}

export function FooterDestination({
  context,
  row,
  path
}: Readonly<{ context: FooterEditorContext; row: JsonObject; path: FooterPath }>) {
  const { t } = useAdminI18n();
  const source =
    row.navigationItemId !== undefined
      ? "navigationItemId"
      : row.externalLinkKey !== undefined
        ? "externalLinkKey"
        : "url";
  const url = String(row.url ?? row.href ?? "");
  const value = String(row[source] ?? "");
  const options =
    source === "url" ? [] : destinationOptions(context, source, t("structure.hidden"));
  if (source !== "url" && value && !options.some((option) => option.value === value)) {
    options.push({ value, label: value, badge: t("structure.hidden"), disabled: true });
  }
  return (
    <div className={styles.destination}>
      <div role="group" aria-label={t("structure.linkType")} className={styles.sources}>
        {sources.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={source === key}
            onClick={() => {
              if (source !== key) footerUpdate(context, path, switchFooterDestination(row, key));
            }}
          >
            <Icon aria-hidden size={15} />
            {t(label)}
          </button>
        ))}
      </div>
      {source !== "url" ? (
        <SearchableSelect
          key={source}
          label={t(
            source === "navigationItemId" ? "structure.navigationItem" : "structure.managedLink"
          )}
          value={value}
          options={options}
          placeholder={t("structure.choose")}
          onChange={(next) => footerUpdate(context, [...path, source], next)}
        />
      ) : (
        <>
          <Field label={t("structure.url")}>
            <TextInput
              required
              dir="ltr"
              placeholder="/pricing"
              aria-invalid={!publicCanonicalUrlSchema.safeParse(url).success}
              value={url}
              maxLength={2048}
              onChange={(event) => {
                const next = event.target.value;
                const field = row.url === undefined && row.href !== undefined ? "href" : "url";
                if (row.openInNewTab && !sanitizePublicHttpUrl(next)) {
                  const updated: JsonObject = { ...row, [field]: next };
                  delete updated.openInNewTab;
                  footerUpdate(context, path, updated);
                } else {
                  footerUpdate(context, [...path, field], next);
                }
              }}
            />
          </Field>
          {sanitizePublicHttpUrl(url) && (
            <label className={`row ${shared.checkboxLabel}`}>
              <input
                className="admin-table-checkbox"
                type="checkbox"
                checked={row.openInNewTab === true}
                onChange={(event) =>
                  footerUpdate(context, [...path, "openInNewTab"], event.target.checked)
                }
              />
              {t("structure.openInNewTab")}
            </label>
          )}
        </>
      )}
    </div>
  );
}
