"use client";

import { useId } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import { SearchableSelect } from "../searchable-select";
import { Field } from "../ui";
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
};

export function ManagedExternalLinkFieldView({
  error,
  externalLinkTypes,
  id,
  isLoading = false,
  label,
  links,
  onChange,
  value
}: Readonly<ManagedExternalLinkFieldViewProps>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const generatedId = useId();
  const controlId = id ?? `managed-external-link-${generatedId.replaceAll(":", "")}`;
  const availableLinks = links.filter(
    (link) => link.status !== "ARCHIVED" && externalLinkTypes.includes(link.type)
  );
  const bilingualLabel = (english?: string | null, arabic?: string | null) =>
    (locale === "ar" ? [arabic?.trim(), english?.trim()] : [english?.trim(), arabic?.trim()])
      .filter(Boolean)
      .join(" / ") || t("common.cta.untitled");

  return (
    <Field error={error ?? undefined} htmlFor={controlId} label={label}>
      <SearchableSelect
        hideLabel
        label={label}
        id={controlId}
        disabled={isLoading}
        placeholder={t("common.cta.managedLink.select")}
        value={value}
        onChange={onChange}
        options={[
          { value: "", label: t("common.cta.managedLink.select") },
          ...availableLinks.map((link) => ({
            value: link.key,
            label: bilingualLabel(link.labelEn, link.labelAr),
            detail: [
              link.key,
              formatAdminDomainLabel(`status.${link.status}` as AdminDomainLabel, i18n)
            ].join(" — "),
            keywords: [link.status, link.type].join(" ")
          }))
        ]}
      />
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
