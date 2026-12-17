"use client";

import { useEffect, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { MediaPicker } from "../media/media-picker";
import { RichTextEditor } from "../rich-text-editor";
import { Button, Field, SelectInput, TextareaInput, TextInput } from "../ui";
import {
  collectionFieldDirection,
  collectionFieldLabel,
  itemValue,
  localizedCollectionValue,
  type AdminField,
  type AdminItem
} from "./collection-manager-config";

export function CollectionField({
  field,
  value,
  onChange,
  isEditing
}: Readonly<{
  field: AdminField;
  value: string;
  onChange: (value: string) => void;
  isEditing: boolean;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const kind = field.kind ?? "text";
  const label = collectionFieldLabel(field, i18n);
  const direction = collectionFieldDirection(field);

  if (kind === "boolean") {
    return (
      <Field label={label}>
        <SelectInput onChange={(event) => onChange(event.target.value)} value={value || "false"}>
          <option value="false">{t("content.values.no")}</option>
          <option value="true">{t("content.values.yes")}</option>
        </SelectInput>
      </Field>
    );
  }
  if (kind === "status") {
    return (
      <Field label={label}>
        <SelectInput onChange={(event) => onChange(event.target.value)} value={value || "DRAFT"}>
          <option value="DRAFT">{formatAdminDomainLabel("status.DRAFT", i18n)}</option>
          <option value="PUBLISHED">{formatAdminDomainLabel("status.PUBLISHED", i18n)}</option>
          <option value="ARCHIVED">{formatAdminDomainLabel("status.ARCHIVED", i18n)}</option>
        </SelectInput>
      </Field>
    );
  }
  if (kind === "media") {
    return (
      <div className="stack">
        <MediaPicker
          allowedCategories={field.allowedMediaCategories}
          label={label}
          onChange={onChange}
          value={value}
        />
        {field.clearable && value ? (
          <Button onClick={() => onChange("")} type="button" variant="secondary">
            {t("common.cta.clearDestination", { label })}
          </Button>
        ) : null}
      </div>
    );
  }
  if (kind === "relation" && field.relation) {
    return <RelationField field={field} onChange={onChange} value={value} />;
  }
  if (kind === "textarea" || kind === "json") {
    return (
      <Field label={label}>
        <TextareaInput
          className={kind === "json" ? "json-editor" : undefined}
          dir={direction === "ltr" ? "ltr" : undefined}
          onChange={(event) => onChange(event.target.value)}
          value={value}
        />
      </Field>
    );
  }
  if (kind === "richText") {
    return <RichTextEditor label={label} onChange={onChange} value={value} />;
  }
  return (
    <Field label={label}>
      <TextInput
        dir={direction === "ltr" ? "ltr" : undefined}
        disabled={field.immutableOnEdit && isEditing}
        onChange={(event) => onChange(event.target.value)}
        type={kind === "number" ? "number" : "text"}
        value={value}
      />
    </Field>
  );
}

function RelationField({
  field,
  value,
  onChange
}: Readonly<{ field: AdminField; value: string; onChange: (value: string) => void }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [options, setOptions] = useState<AdminItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const relation = field.relation;

  useEffect(() => {
    if (!relation) return;
    void api
      .contentList<AdminItem>(relation.endpoint)
      .then(setOptions)
      .catch((loadError: unknown) =>
        setError(localizeAdminError(loadError, i18n, "content.errors.loadOptions"))
      );
  }, [api, i18n, relation]);

  if (!relation) return null;
  return (
    <Field error={error ?? undefined} label={collectionFieldLabel(field, i18n)}>
      <SelectInput onChange={(event) => onChange(event.target.value)} value={value}>
        <option value="">{t("content.values.unassigned")}</option>
        {options.map((option) => {
          const optionValue = itemValue(option, relation.valueKey ?? "id");
          const labelEn = localizedCollectionValue(
            itemValue(option, relation.labelEnKey),
            { key: relation.labelEnKey },
            i18n
          );
          const labelAr = localizedCollectionValue(
            itemValue(option, relation.labelArKey),
            { key: relation.labelArKey },
            i18n
          );
          return (
            <option
              key={option.id}
              value={typeof optionValue === "string" ? optionValue : option.id}
            >
              {locale === "ar" ? `${labelAr} / ${labelEn}` : `${labelEn} / ${labelAr}`}
            </option>
          );
        })}
      </SelectInput>
    </Field>
  );
}
