"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import { Button } from "../ui";
import {
  collectionFieldDirection,
  groupCollectionFormFields,
  localizedEditorKind,
  type CollectionConfig
} from "./collection-manager-config";
import { CollectionField } from "./collection-manager-field";

export function CollectionManagerForm({
  children,
  descriptionRows,
  config,
  editing,
  focusOnMount = false,
  showHeading = true,
  form,
  saving,
  onChange,
  onCancel,
  onSave
}: Readonly<{
  children?: ReactNode;
  descriptionRows?: number;
  config: CollectionConfig;
  editing: boolean;
  focusOnMount?: boolean;
  showHeading?: boolean;
  form: Record<string, string>;
  saving: boolean;
  onChange: (key: string, value: string) => void;
  onCancel?: () => void;
  onSave: () => void;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formFields = groupCollectionFormFields(config.formFields, i18n);
  const readinessWarnings = (config.readinessRules ?? [])
    .filter((rule) => {
      const values = rule.keys.map((key) => Boolean(form[key]?.trim()));
      return rule.mode === "all" ? !values.every(Boolean) : !values.some(Boolean);
    })
    .map((rule) => (rule.labelKey ? t(rule.labelKey) : rule.label));

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus();
  }, [focusOnMount]);

  return (
    <section className={showHeading ? "panel" : "stack"}>
      {showHeading ? (
        <h2 ref={headingRef} tabIndex={focusOnMount ? -1 : undefined}>
          {t(editing ? "content.collection.editRecord" : "content.collection.createRecord")}
        </h2>
      ) : null}
      <fieldset className="grid cols-2 m-0 min-w-0 border-0 p-0" disabled={saving}>
        {formFields.map((entry) =>
          entry.kind === "localized" ? (
            <LocalizedField
              direction={collectionFieldDirection(entry.en)}
              key={entry.key}
              kind={localizedEditorKind(entry.en, entry.key)}
              label={entry.label}
              rows={entry.key === "description" ? descriptionRows : undefined}
              onChange={(language, next) =>
                onChange(language === "ar" ? entry.ar.key : entry.en.key, next)
              }
              required={entry.ar.required || entry.en.required}
              value={{ ar: form[entry.ar.key] ?? "", en: form[entry.en.key] ?? "" }}
            />
          ) : (
            <CollectionField
              field={entry.field}
              isEditing={editing}
              key={entry.field.key}
              onChange={(value) => onChange(entry.field.key, value)}
              value={form[entry.field.key] ?? ""}
            />
          )
        )}
        {children}
      </fieldset>
      {readinessWarnings.length ? (
        <div className="notice" role="status">
          {t("content.collection.readiness", { items: i18n.list(readinessWarnings) })}
        </div>
      ) : null}
      <div className="actions">
        {onCancel ? (
          <Button disabled={saving} onClick={onCancel} type="button" variant="secondary">
            {t("common.actions.cancel")}
          </Button>
        ) : null}
        <Button disabled={saving} onClick={onSave} type="button">
          {t(saving ? "common.actions.working" : "content.collection.save")}
        </Button>
      </div>
    </section>
  );
}
