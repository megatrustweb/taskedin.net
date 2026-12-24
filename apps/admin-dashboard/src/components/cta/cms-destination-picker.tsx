"use client";

import { useId, useState } from "react";
import { FileText, Link2, ExternalLink } from "lucide-react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { SearchableSelect } from "../searchable-select";
import { Button, Field, TextInput } from "../ui";
import {
  inferDestinationState,
  selectDestination,
  type CtaFieldBindings
} from "./destination-picker-state";
import { cmsExternalLinkTypes, type CmsDestinationOptions } from "./use-cms-destination-options";
import { ManagedExternalLinkFieldView } from "./managed-external-link-field";

export type CmsDestinationKind = "page" | "path" | "external";
type EditableDestinationKind = "none" | CmsDestinationKind;

const destinationKinds = ["page", "path", "external"] as const;
const destinationIcons = { page: FileText, path: Link2, external: ExternalLink };

function destinationSnapshot(value: CtaFieldBindings) {
  return JSON.stringify([value.pageId, value.link, value.externalLinkKey]);
}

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
  if (
    (state.kind === "invalid" || state.kind === "legacy") &&
    value.link &&
    allowedKinds.includes("path")
  ) {
    return "path";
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
  actionLabel,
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
  actionLabel?: { ar: string; en: string };
  label: string;
  onChange: (value: CtaFieldBindings) => void;
  options: CmsDestinationOptions;
  value: CtaFieldBindings;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const generatedId = useId();
  const controlId = id ?? `cta-destination-${generatedId.replaceAll(":", "")}`;
  const [choice, setChoice] = useState<{ kind: CmsDestinationKind; baseline: string }>();
  const baseline = destinationSnapshot(value);
  const selectedKind =
    choice?.baseline === baseline && allowedKinds.includes(choice.kind)
      ? choice.kind
      : initialEditableKind(value, allowedKinds, allowDirectHttp);
  const state = inferDestinationState(value, { allowDirectHttp });
  const warning =
    state.kind === "legacy" || state.kind === "invalid" || state.kind === "conflict"
      ? t(state.warningKey)
      : error;
  const warningId = `${controlId}-warning`;
  const describedBy = warning ? warningId : undefined;
  const chooseKind = (kind: CmsDestinationKind) => {
    setChoice({ kind, baseline });
  };
  const commit = (kind: CmsDestinationKind, next: string) => {
    const fields = selectDestination(value, { kind, value: next });
    // Editing a blank field keeps it open. Undoing a committed change restores the saved kind.
    setChoice(next.trim() ? undefined : { kind, baseline: destinationSnapshot(fields) });
    onChange(fields);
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
      <legend className="sr-only">{label}</legend>
      {!hideClear && (
        <div className="cms-destination-picker__heading">
          <strong>{label}</strong>
          <Button
            aria-label={t("common.cta.clearDestination", { label })}
            onClick={() => {
              setChoice(undefined);
              onChange(selectDestination(value, { kind: "none" }));
            }}
            type="button"
            variant="secondary"
          >
            {t("common.actions.clear")}
          </Button>
        </div>
      )}

      {allowedKinds.length > 1 && (
        <div
          aria-label={t("common.cta.kind", { label })}
          className="cms-destination-picker__kinds"
          style={{ gridTemplateColumns: `repeat(${allowedKinds.length},minmax(0,1fr))` }}
          role="radiogroup"
        >
          {destinationKinds
            .filter((kind) => allowedKinds.includes(kind))
            .map((kind) => {
              const Icon = destinationIcons[kind];
              const caption =
                kind === "path" && allowDirectHttp
                  ? t("common.cta.kind.pathWithHttp")
                  : t(`common.cta.kind.${kind}`);
              return (
                <label className="cms-destination-picker__kind" key={kind} title={caption}>
                  <input
                    className="sr-only"
                    aria-label={caption}
                    checked={selectedKind === kind}
                    name={`${controlId}-kind`}
                    onChange={() => chooseKind(kind)}
                    type="radio"
                    value={kind}
                  />
                  <Icon size={14} aria-hidden />
                  <span aria-hidden>
                    {kind === "path" && allowDirectHttp
                      ? t("common.cta.manual")
                      : t(`common.cta.compact.${kind}`)}
                  </span>
                </label>
              );
            })}
        </div>
      )}

      {selectedKind === "page" ? (
        <SearchableSelect
          hideLabel
          label={t("common.cta.kind.page")}
          describedBy={describedBy}
          disabled={isLoading}
          id={`${controlId}-page`}
          value={value.pageId}
          onChange={(next) => commit("page", next)}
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
      ) : null}

      {selectedKind === "path" ? (
        <Field
          hint={allowDirectHttp ? t("common.cta.path.hintWithHttp") : t("common.cta.path.hint")}
          htmlFor={`${controlId}-path`}
          label={t("common.cta.path.label")}
        >
          <TextInput
            aria-describedby={describedBy}
            aria-invalid={state.kind === "invalid" || state.kind === "legacy"}
            dir="ltr"
            maxLength={2048}
            id={`${controlId}-path`}
            onChange={(event) => commit("path", event.target.value)}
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
        <ManagedExternalLinkFieldView
          hideLabel
          label={t("common.cta.kind.external")}
          describedBy={describedBy}
          isLoading={isLoading}
          id={`${controlId}-external`}
          value={value.externalLinkKey}
          onChange={(next) => commit("external", next)}
          placeholder={t("common.cta.external.select")}
          externalLinkTypes={cmsExternalLinkTypes}
          links={options.externalLinks}
          actionLabel={actionLabel}
          onManual={
            allowDirectHttp && allowedKinds.includes("path") ? () => chooseKind("path") : undefined
          }
        />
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
