"use client";

import { isTrustpilotProfileUrl } from "@taskedin/shared-types-validation";
import { useId } from "react";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import { SearchableSelect } from "../searchable-select";
import { Field, TextInput } from "../ui";
import { draftText } from "./item-draft-values";

export function TrustpilotEditor({
  value,
  onChange
}: Readonly<{
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const { api } = useAuth();
  const { data, error, isLoading } = useCmsDestinationOptions(api);
  const key = draftText(value.config.trustpilotExternalLinkKey);
  const url = draftText(value.config.trustpilotUrl);
  const links =
    data?.externalLinks.filter(
      (link) => link.status === "ACTIVE" && isTrustpilotProfileUrl(link.url ?? "")
    ) ?? [];
  const missing = key && data && !links.some((link) => link.key === key);
  const invalid = !!url && !isTrustpilotProfileUrl(url.trim());
  const id = useId();
  const update = (trustpilotExternalLinkKey: string, trustpilotUrl: string) =>
    onChange({
      ...value,
      config: { ...value.config, trustpilotExternalLinkKey, trustpilotUrl }
    });
  return (
    <section className="stack" aria-label={t("widgets.trustpilot.profile")}>
      <SearchableSelect
        id="widget-trustpilotExternalLinkKey"
        label={t("widgets.trustpilot.profile")}
        disabled={isLoading}
        describedBy={id}
        options={[
          { value: "", label: t("widgets.trustpilot.manual") },
          ...links.map((link) => ({
            label: (locale === "ar" ? link.labelAr : link.labelEn) || link.key,
            detail: link.url ?? undefined,
            value: link.key
          }))
        ]}
        value={key}
        onChange={(next) => update(next, next ? "" : url)}
      />
      <small id={id} className="muted">
        {t("widgets.trustpilot.hint")}
      </small>
      {error || missing ? (
        <p role="alert" className="notice">
          {error || t("widgets.trustpilot.invalid")}
        </p>
      ) : null}
      {!key ? (
        <Field
          htmlFor="widget-trustpilotUrl"
          label={t("widgets.trustpilot.manual")}
          error={invalid ? t("widgets.trustpilot.invalid") : undefined}
          errorId={id + "-error"}
        >
          <TextInput
            type="url"
            dir="ltr"
            name="trustpilotUrl"
            autoComplete="off"
            placeholder="https://www.trustpilot.com/"
            maxLength={2048}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? id + "-error" : id}
            value={url}
            onChange={(event) => update("", event.currentTarget.value)}
          />
        </Field>
      ) : null}
      <SearchableSelect
        id="widget-trustpilotStars"
        label={t("widgets.trustpilot.stars")}
        value={String(value.config.trustpilotStars ?? 5)}
        options={Array.from({ length: 11 }, (_, index) => {
          const value = 5 - index / 2;
          return {
            value: String(value),
            label: new Intl.NumberFormat(locale).format(value) + " / 5",
            detail:
              "★".repeat(Math.floor(value)) +
              (value % 1 ? "◐" : "") +
              "☆".repeat(5 - Math.ceil(value))
          };
        })}
        onChange={(stars) =>
          onChange({ ...value, config: { ...value.config, trustpilotStars: Number(stars) } })
        }
      />
      <LocalizedField
        id="widget-trustpilotLabel"
        maxLength={120}
        label={t("widgets.trustpilot.label")}
        value={{
          en: draftText(value.contentEn.trustpilotLabel),
          ar: draftText(value.contentAr.trustpilotLabel)
        }}
        onChange={(language, label) => {
          const field = language === "ar" ? "contentAr" : "contentEn";
          onChange({ ...value, [field]: { ...value[field], trustpilotLabel: label } });
        }}
      />
    </section>
  );
}
