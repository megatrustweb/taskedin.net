"use client";

import { useState } from "react";

import { LocalizedField } from "../../../../components/localized-field";
import { Field, TextareaInput } from "../../../../components/ui";
import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";
import type { JsonObject, JsonValue } from "../../../../lib/types";
import type { AdminEditorIssue } from "../../../editor-safety/editor-issues";
import { issueMessage } from "../issue-fields";
import type { FieldConfig, WidgetEditorProps, WidgetEditorValue } from "../types";

export function JsonConfigField({
  error,
  field,
  id,
  value,
  onChange
}: Readonly<{
  error?: string;
  field: FieldConfig;
  id: string;
  value: unknown;
  onChange: (value: JsonValue) => void;
}>) {
  const [raw, setRaw] = useState(JSON.stringify(value ?? [], null, 2));
  return (
    <Field
      error={error}
      errorId={error ? `${id}-error` : undefined}
      htmlFor={id}
      label={field.label}
    >
      <TextareaInput
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error) || undefined}
        className="json-editor"
        dir="ltr"
        id={id}
        onChange={(event) => {
          setRaw(event.target.value);
          try {
            onChange(JSON.parse(event.target.value) as JsonValue);
          } catch {
            onChange([]);
          }
        }}
        value={raw}
      />
    </Field>
  );
}

export function JsonArrayField({
  fieldKey,
  issues = [],
  value,
  onChange
}: Readonly<{
  fieldKey: string;
  issues?: readonly AdminEditorIssue[];
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const id = `widget-${fieldKey}`;
  const error = issueMessage(issues, `config.${fieldKey}`);
  const [raw, setRaw] = useState(JSON.stringify(value.config[fieldKey] ?? [], null, 2));
  return (
    <Field
      error={error}
      errorId={error ? `${id}-error` : undefined}
      htmlFor={id}
      label={t("widgets.common.jsonArray", { field: fieldKey })}
    >
      <TextareaInput
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error) || undefined}
        className="json-editor"
        dir="ltr"
        id={id}
        onChange={(event) => {
          setRaw(event.target.value);
          try {
            onChange({
              ...value,
              config: { ...value.config, [fieldKey]: JSON.parse(event.target.value) as JsonValue }
            });
          } catch {
            onChange({ ...value, config: { ...value.config, [fieldKey]: [] } });
          }
        }}
        value={raw}
      />
    </Field>
  );
}

export function JsonWidgetEditor({
  value,
  onChange,
  activeTab = "advanced",
  issues = []
}: WidgetEditorProps) {
  const { t } = useOptionalAdminI18n();
  const [contentAr, setContentAr] = useState(JSON.stringify(value.contentAr, null, 2));
  const [contentEn, setContentEn] = useState(JSON.stringify(value.contentEn, null, 2));
  const [config, setConfig] = useState(JSON.stringify(value.config, null, 2));
  const configError = issueMessage(issues, "config");

  function parse(raw: string): JsonObject {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
        ? (parsed as JsonObject)
        : {};
    } catch {
      return {};
    }
  }

  if (activeTab === "content") {
    return (
      <LocalizedField
        errors={{
          ar: issueMessage(issues, "contentAr"),
          en: issueMessage(issues, "contentEn")
        }}
        id="widget-content-json"
        kind="textarea"
        label={t("widgets.common.contentJson")}
        onChange={(language, next) => {
          if (language === "ar") {
            setContentAr(next);
            onChange({ ...value, contentAr: parse(next) });
          } else {
            setContentEn(next);
            onChange({ ...value, contentEn: parse(next) });
          }
        }}
        rows={14}
        value={{ ar: contentAr, en: contentEn }}
      />
    );
  }

  if (activeTab !== "advanced") {
    return <p className="editor-empty-note">{t("widgets.common.noSettings")}</p>;
  }

  return (
    <div className="stack">
      <strong>{t("widgets.common.advancedFallback")}</strong>
      <div className="grid">
        <Field
          error={configError}
          errorId={configError ? "widget-config-json-error" : undefined}
          htmlFor="widget-config-json"
          label={t("widgets.common.configJson")}
        >
          <TextareaInput
            aria-describedby={configError ? "widget-config-json-error" : undefined}
            aria-invalid={Boolean(configError) || undefined}
            className="json-editor"
            dir="ltr"
            id="widget-config-json"
            onChange={(event) => {
              setConfig(event.target.value);
              onChange({ ...value, config: parse(event.target.value) });
            }}
            value={config}
          />
        </Field>
      </div>
    </div>
  );
}
