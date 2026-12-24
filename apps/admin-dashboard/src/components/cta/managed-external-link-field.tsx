"use client";

import { useId, useState } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { SearchableSelect, type SearchOption } from "../searchable-select";
import { Field } from "../ui";
import { ManualExternalLinkDialog } from "./manual-external-link-dialog";
import {
  useCmsDestinationOptions,
  type CmsExternalLinkDestinationOption,
  type CmsExternalLinkType
} from "./use-cms-destination-options";

export type ManagedExternalLinkFieldViewProps = {
  error?: string | null;
  externalLinkTypes: readonly CmsExternalLinkType[];
  id?: string;
  isLoading?: boolean;
  label: string;
  links: readonly CmsExternalLinkDestinationOption[];
  onChange: (key: string) => void;
  value: string;
  placeholder?: string;
  describedBy?: string;
  hideLabel?: boolean;
  onManual?: () => void;
  actionLabel?: { ar: string; en: string };
};

// Not a possible external-link key. The sentinel never reaches a block snapshot.
export const manualLinkChoice = ":manual";
export function externalLinkChoices(
  choices: readonly SearchOption[],
  current: string,
  manual: string,
  placeholder: string
): SearchOption[] {
  return [
    { value: manualLinkChoice, label: manual },
    { value: "", label: placeholder },
    ...(current && !choices.some((item) => item.value === current)
      ? [{ value: current, label: current, disabled: true }]
      : []),
    ...choices
  ];
}

export function ManagedExternalLinkFieldView({
  error,
  externalLinkTypes,
  id,
  isLoading = false,
  label,
  links,
  onChange,
  onManual,
  placeholder,
  describedBy,
  hideLabel,
  actionLabel,
  value
}: Readonly<ManagedExternalLinkFieldViewProps>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const generatedId = useId();
  const controlId = id ?? `managed-external-link-${generatedId.replaceAll(":", "")}`;
  const [showManual, setShowManual] = useState(false);
  const [created, setCreated] = useState<CmsExternalLinkDestinationOption>();
  const withCreated =
    created && created.key === value && !links.some((item) => item.key === value)
      ? [created, ...links]
      : links;
  const availableLinks = withCreated.filter(
    (link) => link.status !== "ARCHIVED" && externalLinkTypes.includes(link.type)
  );
  const bilingualLabel = (english?: string | null, arabic?: string | null) =>
    (locale === "ar" ? [arabic?.trim(), english?.trim()] : [english?.trim(), arabic?.trim()])
      .filter(Boolean)
      .join(" / ") || t("common.cta.untitled");

  const empty = placeholder ?? t("common.cta.managedLink.select");
  const choices = availableLinks.map((link) => ({
    value: link.key,
    label: bilingualLabel(link.labelEn, link.labelAr),
    detail: [
      link.key,
      formatAdminDomainLabel(`status.${link.status}` as AdminDomainLabel, i18n)
    ].join(" — "),
    keywords: [link.status, link.type].join(" ")
  }));
  const controls = (
    <>
      <SearchableSelect
        hideLabel
        label={label}
        id={controlId}
        describedBy={describedBy}
        disabled={isLoading}
        placeholder={empty}
        value={value}
        onChange={(next) => {
          if (next !== manualLinkChoice) onChange(next);
          else if (onManual) onManual();
          else setShowManual(true);
        }}
        options={externalLinkChoices(choices, value, t("common.cta.manual"), empty)}
      />
      {showManual && (
        <ManualExternalLinkDialog
          types={externalLinkTypes}
          initialLabel={actionLabel}
          onCancel={() => setShowManual(false)}
          onCreated={(item) => {
            setCreated(item);
            setShowManual(false);
            onChange(item.key);
          }}
        />
      )}
    </>
  );
  return hideLabel ? (
    controls
  ) : (
    <Field error={error ?? undefined} htmlFor={controlId} label={label}>
      {controls}
      {isLoading ? <p className="muted">{t("common.cta.loadingLinks")}</p> : null}
    </Field>
  );
}

export function ManagedExternalLinkField(
  props: Readonly<Omit<ManagedExternalLinkFieldViewProps, "error" | "isLoading" | "links">>
) {
  const { api } = useAuth();
  const options = useCmsDestinationOptions(api);

  return (
    <ManagedExternalLinkFieldView
      {...props}
      error={options.error}
      isLoading={options.isLoading}
      links={options.data?.externalLinks ?? []}
    />
  );
}
