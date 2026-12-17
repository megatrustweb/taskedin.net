"use client";

import { useId, useState } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { SearchableSelect } from "../searchable-select";
import { Button, Field, TextInput } from "../ui";
import {
  inferDestinationState,
  selectDestination,
  type CtaFieldBindings
} from "./destination-picker-state";
import type { CmsDestinationOptions } from "./use-cms-destination-options";

export type CmsDestinationKind = "page" | "path" | "external";
type EditableDestinationKind = "none" | CmsDestinationKind;

const destinationKinds = ["page", "path", "external"] as const;

function initialEditableKind(
  value: CtaFieldBindings,
  allowedKinds: readonly CmsDestinationKind[],
  allowDirectHttp: boolean
): EditableDestinationKind {
  const state = inferDestinationState(value, { allowDirectHttp });
  if (
    (state.kind === "page" || state.kind === "path" || state.kind === "external") &&
    allowedKinds.includes(state.kind)
  ) {
    return state.kind;
  }
  return allowedKinds.length === 1 ? (allowedKinds[0] ?? "none") : "none";
}

export function CmsDestinationPicker({
  allowDirectHttp = false,
  allowedKinds = destinationKinds,
  error,
  id,
  isLoading = false,
  hideClear = false,
  label,
  onChange,
  options,
  value
}: Readonly<{
  allowedKinds?: readonly CmsDestinationKind[];
  allowDirectHttp?: boolean;
  error?: string | null;
  id?: string;
  isLoading?: boolean;
  hideClear?: boolean;
  label: string;
  onChange: (value: CtaFieldBindings) => void;
  options: CmsDestinationOptions;
  value: CtaFieldBindings;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const generatedId = useId();
  const controlId = id ?? `cta-destination-${generatedId.replaceAll(":", "")}`;
  const [selectedKind, setSelectedKind] = useState<EditableDestinationKind>(() =>
    initialEditableKind(value, allowedKinds, allowDirectHttp)
  );
  const state = inferDestinationState(value, { allowDirectHttp });
  const warning =
    state.kind === "legacy" || state.kind === "invalid" || state.kind === "conflict"
      ? t(state.warningKey)
      : error;
  const warningId = `${controlId}-warning`;
  const describedBy = warning ? warningId : undefined;
  const chooseKind = (kind: Exclude<EditableDestinationKind, "none">) => {
    setSelectedKind(kind);
  };
  const bilingualLabel = (english?: string | null, arabic?: string | null) =>
    (locale === "ar" ? [arabic?.trim(), english?.trim()] : [english?.trim(), arabic?.trim()])
      .filter(Boolean)
      .join(" / ") || t("common.cta.untitled");
  const domainLabel = (value: AdminDomainLabel) => formatAdminDomainLabel(value, i18n);

  return (
    <fieldset
      aria-describedby={describedBy}
      className="cms-destination-picker"
      data-destination-state={state.kind}
      id={controlId}
      tabIndex={-1}
    >
      <div className="cms-destination-picker__heading">
        <legend>{label}</legend>
        {!hideClear ? (
          <Button
            aria-label={t("common.cta.clearDestination", { label })}
            onClick={() => {
              setSelectedKind("none");
              onChange(selectDestination(value, { kind: "none" }));
            }}
            type="button"
            variant="secondary"
          >
            {t("common.actions.clear")}
          </Button>
        ) : null}
      </div>

      <div
        aria-label={t("common.cta.kind", { label })}
        className="cms-destination-picker__kinds"
        role="radiogroup"
      >
        {destinationKinds
          .filter((kind) => allowedKinds.includes(kind))
          .map((kind) => (
            <label className="cms-destination-picker__kind" key={kind}>
              <input
                checked={selectedKind === kind}
                name={`${controlId}-kind`}
                onChange={() => chooseKind(kind)}
                type="radio"
                value={kind}
              />
              <span>
                {kind === "path" && allowDirectHttp
                  ? t("common.cta.kind.pathWithHttp")
                  : t(`common.cta.kind.${kind}`)}
              </span>
            </label>
          ))}
      </div>

      {selectedKind === "page" ? (
        <Field htmlFor={`${controlId}-page`} label={t("common.cta.kind.page")}>
          <SearchableSelect
            hideLabel
            label={t("common.cta.kind.page")}
            describedBy={describedBy}
            disabled={isLoading}
            id={`${controlId}-page`}
            value={value.pageId}
            onChange={(next) => onChange(selectDestination(value, { kind: "page", value: next }))}
            options={[
              { value: "", label: t("common.cta.page.select") },
              ...options.pages.map((page) => ({
                value: page.id,
                label: bilingualLabel(page.titleEn, page.titleAr),
                detail: [
                  domainLabel(`status.${page.status}` as AdminDomainLabel),
                  domainLabel(`pagePurpose.${page.purpose}` as AdminDomainLabel)
                ].join(" — "),
                keywords: [page.status, page.purpose].join(" ")
              }))
            ]}
          />
        </Field>
      ) : null}

      {selectedKind === "path" ? (
        <Field
          hint={allowDirectHttp ? t("common.cta.path.hintWithHttp") : t("common.cta.path.hint")}
          htmlFor={`${controlId}-path`}
          label={t("common.cta.path.label")}
        >
          <TextInput
            aria-describedby={describedBy}
            id={`${controlId}-path`}
            onChange={(event) =>
              onChange(selectDestination(value, { kind: "path", value: event.target.value }))
            }
            placeholder={
              allowDirectHttp
                ? t("common.cta.path.placeholderWithHttp")
                : t("common.cta.path.placeholder")
            }
            value={value.link}
          />
        </Field>
      ) : null}

      {selectedKind === "external" ? (
        <Field htmlFor={`${controlId}-external`} label={t("common.cta.kind.external")}>
          <SearchableSelect
            hideLabel
            label={t("common.cta.kind.external")}
            describedBy={describedBy}
            disabled={isLoading}
            id={`${controlId}-external`}
            value={value.externalLinkKey}
            onChange={(next) =>
              onChange(selectDestination(value, { kind: "external", value: next }))
            }
            options={[
              { value: "", label: t("common.cta.external.select") },
              ...options.externalLinks.map((link) => ({
                value: link.key,
                label: bilingualLabel(link.labelEn, link.labelAr),
                detail: [link.key, domainLabel(`status.${link.status}` as AdminDomainLabel)].join(
                  " — "
                ),
                keywords: [link.status, link.type].join(" ")
              }))
            ]}
          />
        </Field>
      ) : null}

      {isLoading ? <p className="muted">{t("common.cta.loadingDestinations")}</p> : null}
      {warning ? (
        <p className="cms-destination-picker__warning notice" id={warningId} role="alert">
          {warning}
        </p>
      ) : null}
    </fieldset>
  );
}
