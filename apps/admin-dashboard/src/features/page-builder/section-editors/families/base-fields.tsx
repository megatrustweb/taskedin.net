"use client";

import { CtaEditor } from "../../../../components/cta/cta-editor";
import { ManagedExternalLinkField } from "../../../../components/cta/managed-external-link-field";
import { useCmsDestinationOptions } from "../../../../components/cta/use-cms-destination-options";
import { LocalizedField, type LocalizedFieldKind } from "../../../../components/localized-field";
import { Field, SelectInput, TextInput } from "../../../../components/ui";
import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../../lib/auth-context";
import type { JsonObject, JsonValue } from "../../../../lib/types";
import type { AdminEditorIssue } from "../../../editor-safety/editor-issues";
import { ConfiguredMedia } from "./configured-media";
import { BillingPeriodField, ContactLinksField, FaqCategoryField } from "./collection-options";
import {
  getConfiguredFieldValue,
  managedTextInputHintForField,
  sectionTextKind,
  sectionTextRows
} from "../field-helpers";
import { issueMessage } from "../issue-fields";
import type { FieldConfig, WidgetConfig, WidgetEditorValue } from "../types";
import { localizedWidgetFieldLabel } from "../widget-localization";
import { JsonConfigField } from "./json-fields";

export { JsonArrayField, JsonWidgetEditor } from "./json-fields";

export const bilingualText = (
  key: string,
  label: string,
  kind: FieldConfig["kind"] = sectionTextKind(key),
  presets?: readonly string[]
): FieldConfig => ({ key, label, kind, presets, target: "content" });

export const media = (key: string, label: string, presets?: readonly string[]): FieldConfig => ({
  key,
  label,
  kind: "media",
  presets,
  target: "config",
  tab: "content"
});

export const sectionCta = (
  position: "primary" | "secondary",
  label: string,
  presets?: readonly string[]
): FieldConfig => ({
  key: `${position}Cta`,
  kind: "cta",
  label,
  labelKey: `${position}CtaLabel`,
  destination: {
    pageIdKey: `${position}CtaPageId`,
    linkKey: `${position}CtaLink`,
    legacyLinkKeys: position === "primary" ? ["link", "url"] : [],
    externalLinkKey: `${position}CtaExternalLinkKey`
  },
  presets,
  target: "content"
});

export const baseSectionConfigs: Record<string, WidgetConfig> = {
  hero: {
    title: "Hero",
    fields: [
      bilingualText("eyebrow", "Eyebrow", "text", ["homeHeroV2"]),
      bilingualText("title", "Title", "textarea"),
      bilingualText("subtitle", "Subtitle"),
      bilingualText("description", "Description", "formattedText"),
      sectionCta("primary", "Primary CTA"),
      sectionCta("secondary", "Secondary CTA"),
      media("mediaId", "Hero media"),
      media("desktopMediaId", "Desktop product media", ["homeHeroV2"]),
      media("mobileMediaId", "Mobile product media", ["homeHeroV2"]),
      bilingualText("supportingPoints", "Supporting points", "textarea")
    ]
  },
  inner_hero: {
    title: "Inner Hero",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("exploreLabel", "Explore features link", "text", ["featuresIndexHero"]),
      bilingualText("mediaAlt", "Image alternative text", "text", ["contactHero"]),
      bilingualText("description", "Description", "formattedText"),
      sectionCta("primary", "Primary CTA"),
      sectionCta("secondary", "Secondary CTA"),
      media("backgroundMediaId", "Background media"),
      media("mediaId", "Hero media"),
      { key: "showBreadcrumbs", label: "Show breadcrumbs", kind: "boolean", target: "config" }
    ]
  },
  rich_text: {
    title: "Rich Text",
    fields: [bilingualText("heading", "Heading"), bilingualText("html", "Rich text", "richText")]
  },
  cta_banner: {
    title: "CTA Banner",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("supportNote", "Support note"),
      sectionCta("primary", "Primary CTA"),
      sectionCta("secondary", "Secondary CTA"),
      media("backgroundMediaId", "Background media")
    ]
  }
};

export function ConfiguredField({
  field,
  initialLanguage,
  issues = [],
  value,
  onChange
}: Readonly<{
  field: FieldConfig;
  initialLanguage?: "ar" | "en";
  issues?: readonly AdminEditorIssue[];
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const label = localizedWidgetFieldLabel(field.key, field.label, translator);
  const targetId = `widget-${field.key}`;
  const configError = issueMessage(issues, `config.${field.key}`);
  if (field.kind === "cta") {
    return <ConfiguredCtaField field={{ ...field, label }} onChange={onChange} value={value} />;
  }
  if (field.kind === "externalLink") {
    const current = getConfiguredFieldValue(field, value.config[field.key]);
    return (
      <ManagedExternalLinkField
        externalLinkTypes={field.externalLinkTypes ?? []}
        id={targetId}
        label={label}
        onChange={(next) => onChange({ ...value, config: { ...value.config, [field.key]: next } })}
        value={typeof current === "string" ? current : ""}
      />
    );
  }

  const target = field.target === "config" ? value.config : value.contentEn;
  const current = getConfiguredFieldValue(field, target[field.key]);
  const setConfigValue = (next: JsonValue) =>
    onChange({ ...value, config: { ...value.config, [field.key]: next } });
  const setLocalizedValue = (language: "contentAr" | "contentEn", next: JsonValue) =>
    onChange({ ...value, [language]: { ...value[language], [field.key]: next } });

  if (field.target === "config") {
    if (field.kind === "contactLinks") {
      return <ContactLinksField value={value} onChange={onChange} />;
    }
    if (field.kind === "billingPeriod" || field.kind === "faqCategory") {
      const Control = field.kind === "billingPeriod" ? BillingPeriodField : FaqCategoryField;
      return (
        <Control
          id={targetId}
          label={label}
          error={configError}
          value={typeof current === "string" ? current : ""}
          onChange={setConfigValue}
        />
      );
    }
    if (field.kind === "media") {
      return (
        <div
          aria-describedby={configError ? `${targetId}-error` : undefined}
          aria-invalid={Boolean(configError) || undefined}
          id={targetId}
          tabIndex={-1}
        >
          <ConfiguredMedia fieldKey={field.key} label={label} onChange={onChange} value={value} />
          {configError ? (
            <span className="field-error" id={`${targetId}-error`}>
              {configError}
            </span>
          ) : null}
        </div>
      );
    }
    if (
      field.kind === "boolean" &&
      (field.key === "showBreadcrumbs" ||
        field.presets?.some((p) => p === "blogsIndex" || p === "blogsFeatured"))
    ) {
      return (
        <label className="editor-checkbox">
          <input
            id={targetId}
            type="checkbox"
            aria-invalid={Boolean(configError) || undefined}
            checked={Boolean(current)}
            onChange={(event) => setConfigValue(event.target.checked)}
          />
          {label}
          {configError && <span className="field-error">{configError}</span>}
        </label>
      );
    }
    if (field.kind === "boolean") {
      return (
        <Field
          error={configError}
          errorId={configError ? `${targetId}-error` : undefined}
          htmlFor={targetId}
          label={label}
        >
          <SelectInput
            aria-describedby={configError ? `${targetId}-error` : undefined}
            aria-invalid={Boolean(configError) || undefined}
            id={targetId}
            onChange={(event) => setConfigValue(event.target.value === "true")}
            value={String(Boolean(current))}
          >
            <option value="false">{translator.t("widgets.common.hiddenNo")}</option>
            <option value="true">{translator.t("widgets.common.visibleYes")}</option>
          </SelectInput>
        </Field>
      );
    }
    if (field.kind === "json") {
      return (
        <JsonConfigField
          error={configError}
          field={{ ...field, label }}
          id={targetId}
          onChange={setConfigValue}
          value={current}
        />
      );
    }
    if (field.kind === "number") {
      return (
        <Field
          error={configError}
          errorId={configError ? `${targetId}-error` : undefined}
          htmlFor={targetId}
          label={label}
        >
          <TextInput
            aria-describedby={configError ? `${targetId}-error` : undefined}
            aria-invalid={Boolean(configError) || undefined}
            id={targetId}
            max={field.max}
            min={field.min}
            onChange={(event) => {
              const raw = event.currentTarget.value;
              setConfigValue(raw === "" ? "" : Number(raw));
            }}
            step={field.step}
            type="number"
            value={typeof current === "number" && Number.isFinite(current) ? current : ""}
          />
        </Field>
      );
    }
    return (
      <Field
        error={configError}
        errorId={configError ? `${targetId}-error` : undefined}
        htmlFor={targetId}
        label={label}
      >
        <TextInput
          aria-describedby={configError ? `${targetId}-error` : undefined}
          aria-invalid={Boolean(configError) || undefined}
          dir="ltr"
          id={targetId}
          maxLength={field.max}
          onChange={(event) => setConfigValue(event.target.value)}
          value={typeof current === "string" ? current : ""}
        />
      </Field>
    );
  }

  const fallback = field.key === "hubText" ? "Tasked<highlight>in</highlight>" : "";
  const localizedKind: LocalizedFieldKind =
    field.kind === "richText"
      ? "richText"
      : field.kind === "formattedText"
        ? "formattedText"
        : field.kind === "textarea"
          ? "textarea"
          : "text";

  return (
    <LocalizedField
      errors={{
        ar: issueMessage(issues, `contentAr.${field.key}`),
        en: issueMessage(issues, `contentEn.${field.key}`)
      }}
      hint={managedTextInputHintForField(field.key, field.kind, translator)}
      id={targetId}
      kind={localizedKind}
      initialLanguage={initialLanguage}
      label={label}
      maxLength={field.max}
      onChange={(language, next) =>
        setLocalizedValue(language === "ar" ? "contentAr" : "contentEn", next)
      }
      rows={sectionTextRows(field.key)}
      value={{
        ar: String(value.contentAr[field.key] ?? field.localizedDefault?.ar ?? fallback),
        en: String(value.contentEn[field.key] ?? field.localizedDefault?.en ?? fallback)
      }}
    />
  );
}

function stringConfigValue(config: JsonObject, key: string): string {
  const value = config[key];
  return typeof value === "string" ? value : "";
}

function ConfiguredCtaField({
  field,
  onChange,
  value
}: Readonly<{
  field: FieldConfig;
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const { api } = useAuth();
  const options = useCmsDestinationOptions(api);
  if (!field.labelKey || !field.destination) return null;

  const destination = field.destination;
  const link =
    [destination.linkKey, ...(destination.legacyLinkKeys ?? [])]
      .map((key) => stringConfigValue(value.config, key))
      .find((candidate) => candidate.trim()) ?? "";

  return (
    <CtaEditor
      error={options.error}
      id={`widget-${field.key}`}
      isLoading={options.isLoading}
      label={field.label}
      onChange={(next) => {
        const config = { ...value.config };
        for (const key of [
          destination.pageIdKey,
          destination.linkKey,
          destination.externalLinkKey,
          ...(destination.legacyLinkKeys ?? [])
        ]) {
          delete config[key];
        }
        if (next.pageId) config[destination.pageIdKey] = next.pageId;
        if (next.link) config[destination.linkKey] = next.link;
        if (next.externalLinkKey) {
          config[destination.externalLinkKey] = next.externalLinkKey;
        }
        onChange({
          ...value,
          config,
          contentAr: { ...value.contentAr, [field.labelKey!]: next.labelAr },
          contentEn: { ...value.contentEn, [field.labelKey!]: next.labelEn }
        });
      }}
      options={options.data ?? { externalLinks: [], pages: [] }}
      value={{
        externalLinkKey: stringConfigValue(value.config, destination.externalLinkKey),
        labelAr: String(value.contentAr[field.labelKey] ?? ""),
        labelEn: String(value.contentEn[field.labelKey] ?? ""),
        link,
        pageId: stringConfigValue(value.config, destination.pageIdKey)
      }}
    />
  );
}
