"use client";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { JsonObject, JsonValue } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput, TextInput } from "../ui";
import { FaqNextStepsEditor } from "./faq-next-steps-editor";
import {
  writePolicyLocalizedField,
  writePolicySharedDestination,
  writePolicySetting
} from "./policy-widget-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  sectionTextKind,
  sectionTextRows
} from "../../features/page-builder/section-editors/field-helpers";
import { localizedWidgetFieldLabel } from "../../features/page-builder/section-editors/widget-localization";

export type PolicyWidgetPreset = "policyHero" | "policyDocument" | "policyRelated" | "policyCta";

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

function booleanValue(value: JsonValue | undefined, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function localizedValue(value: WidgetEditorValue, key: string) {
  return { ar: stringValue(value.contentAr[key]), en: stringValue(value.contentEn[key]) };
}

export function PolicyWidgetEditor({
  onChange,
  preset,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  preset: PolicyWidgetPreset;
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const policy = objectValue(value.config.policy);
  const setPolicy = (key: string, next: JsonValue) =>
    onChange(writePolicySetting(value, key, next));
  const setLocalized = (key: string, language: "ar" | "en", next: string) =>
    onChange(writePolicyLocalizedField(value, key, language, next));

  if (preset === "policyHero") {
    return (
      <div className="stack">
        <div className="grid cols-2">
          {[
            "eyebrow",
            "title",
            "description",
            "homeLabel",
            "effectiveDateLabel",
            "lastUpdatedLabel",
            "languageLabel",
            "languageValue",
            "missingDateLabel"
          ].map((key) => (
            <LocalizedField
              initialLanguage={translator.locale}
              key={key}
              kind={sectionTextKind(key)}
              maxLength={2000}
              rows={sectionTextRows(key)}
              label={localizedWidgetFieldLabel(key, key.replace(/([A-Z])/g, " $1"), translator)}
              onChange={(language, next) => setLocalized(key, language, next)}
              value={localizedValue(value, key)}
            />
          ))}
          <Field hint={t("widgets.policy.dateHint")} label={t("widgets.policy.effectiveDate")}>
            <TextInput
              onChange={(event) => setPolicy("effectiveDate", event.target.value || null)}
              type="date"
              value={stringValue(policy.effectiveDate)}
            />
          </Field>
          <Field hint={t("widgets.policy.dateHint")} label={t("widgets.policy.lastUpdatedDate")}>
            <TextInput
              onChange={(event) => setPolicy("lastUpdatedDate", event.target.value || null)}
              type="date"
              value={stringValue(policy.lastUpdatedDate)}
            />
          </Field>
          <Field label={t("widgets.policy.breadcrumb")}>
            <SelectInput
              onChange={(event) => setPolicy("showBreadcrumb", event.target.value === "true")}
              value={String(booleanValue(policy.showBreadcrumb, true))}
            >
              <option value="true">{t("widgets.policy.visible")}</option>
              <option value="false">{t("widgets.policy.hidden")}</option>
            </SelectInput>
          </Field>
        </div>
      </div>
    );
  }

  if (preset === "policyDocument") {
    return (
      <div className="stack">
        <div className="grid cols-2">
          <Field label={t("widgets.policy.copyStatus")}>
            <SelectInput
              onChange={(event) => setPolicy("copyStatus", event.target.value)}
              value={stringValue(policy.copyStatus) || "pending"}
            >
              <option value="pending">{t("widgets.policy.copy.pending")}</option>
              <option value="approved">{t("widgets.policy.copy.approved")}</option>
            </SelectInput>
          </Field>
          <Field label={t("widgets.policy.tableOfContents")}>
            <SelectInput
              onChange={(event) => setPolicy("showTableOfContents", event.target.value === "true")}
              value={String(booleanValue(policy.showTableOfContents, true))}
            >
              <option value="true">{t("widgets.policy.visible")}</option>
              <option value="false">{t("widgets.policy.hidden")}</option>
            </SelectInput>
          </Field>
          {[
            ["tableOfContentsLabel", "Table-of-contents label", "text"],
            ["pendingNotice", "Pending legal-copy notice", "textarea"],
            ["emptyState", "Missing-locale empty state", "textarea"],
            ["html", "Policy document", "richText"]
          ].map(([key, label, kind]) => (
            <LocalizedField
              initialLanguage={translator.locale}
              key={key}
              kind={kind as "text" | "textarea" | "richText"}
              label={localizedWidgetFieldLabel(key, label, translator)}
              onChange={(language, next) => setLocalized(key, language, next)}
              value={localizedValue(value, key)}
            />
          ))}
        </div>
      </div>
    );
  }

  if (preset === "policyRelated") {
    return (
      <div className="stack">
        <div className="grid cols-2">
          {["eyebrow", "title", "description"].map((key) => (
            <LocalizedField
              initialLanguage={translator.locale}
              key={key}
              kind={sectionTextKind(key)}
              maxLength={2000}
              rows={sectionTextRows(key)}
              label={localizedWidgetFieldLabel(key, key.replace(/([A-Z])/g, " $1"), translator)}
              onChange={(language, next) => setLocalized(key, language, next)}
              value={localizedValue(value, key)}
            />
          ))}
        </div>
        <FaqNextStepsEditor
          ariaLabel={t("widgets.policy.related.title")}
          defaultIconKey="document"
          description={t("widgets.policy.related.description")}
          emptyLabel={t("widgets.policy.related.empty")}
          iconOptions={[
            { value: "document", label: t("widgets.policy.icon.document") },
            { value: "privacy", label: t("widgets.policy.icon.privacy") },
            { value: "terms", label: t("widgets.policy.icon.terms") },
            { value: "returns", label: t("widgets.policy.icon.returns") },
            { value: "delivery", label: t("widgets.policy.icon.delivery") },
            { value: "contact", label: t("widgets.policy.icon.contact") },
            { value: "help", label: t("widgets.policy.icon.help") }
          ]}
          idPrefix="policy-related"
          onChange={onChange}
          title={t("widgets.policy.related.title")}
          value={value}
        />
      </div>
    );
  }

  return <PolicyCtaEditor onChange={onChange} value={value} />;
}

function PolicyCtaEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const actionLink =
    stringValue(value.contentEn.actionLink) || stringValue(value.contentAr.actionLink);
  const actionPageId =
    stringValue(value.contentEn.actionPageId) || stringValue(value.contentAr.actionPageId);
  const actionExternalLinkKey =
    stringValue(value.contentEn.actionExternalLinkKey) ||
    stringValue(value.contentAr.actionExternalLinkKey);
  return (
    <div className="grid cols-2">
      {["title", "description"].map((key) => (
        <LocalizedField
          initialLanguage={translator.locale}
          key={key}
          kind={sectionTextKind(key)}
          maxLength={2000}
          rows={sectionTextRows(key)}
          label={localizedWidgetFieldLabel(key, key.replace(/([A-Z])/g, " $1"), translator)}
          onChange={(language, next) =>
            onChange(writePolicyLocalizedField(value, key, language, next))
          }
          value={localizedValue(value, key)}
        />
      ))}
      <CtaEditor
        error={destinationOptions.error}
        id="policy-cta"
        isLoading={destinationOptions.isLoading}
        label={t("widgets.policy.action")}
        onChange={(next) => {
          const withArabicLabel = writePolicyLocalizedField(
            value,
            "actionLabel",
            "ar",
            next.labelAr
          );
          const withLabels = writePolicyLocalizedField(
            withArabicLabel,
            "actionLabel",
            "en",
            next.labelEn
          );
          onChange(writePolicySharedDestination(withLabels, next));
        }}
        options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
        value={{
          externalLinkKey: actionExternalLinkKey,
          labelAr: stringValue(value.contentAr.actionLabel),
          labelEn: stringValue(value.contentEn.actionLabel),
          link: actionLink,
          pageId: actionPageId
        }}
      />
    </div>
  );
}
