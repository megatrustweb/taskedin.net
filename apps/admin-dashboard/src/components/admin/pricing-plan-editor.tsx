"use client";

import type { Dispatch, SetStateAction } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { PricingModeFields } from "../../features/pricing/pricing-mode-fields";
import type { PricingModule, PublicRequestType } from "../../lib/types";
import { CmsDestinationPicker } from "../cta/cms-destination-picker";
import type { CmsDestinationOptions } from "../cta/use-cms-destination-options";
import { BidiIsolate } from "../bidi-isolate";
import { LocalizedField } from "../localized-field";
import { Button, Field, SelectInput, TextInput } from "../ui";
import { pricingListItem, type LocalizedListItem, type PricingPlanForm } from "./pricing-plan-form";

function LocalizedListEditor({
  items,
  kind,
  onChange
}: Readonly<{
  items: LocalizedListItem[];
  kind: "features" | "limits";
  onChange: (items: LocalizedListItem[]) => void;
}>) {
  const { number, t } = useAdminI18n();
  const prefix = `pricing.plans.${kind}` as const;
  return (
    <section className="pricing-admin-list-editor">
      <div className="row between">
        <div>
          <strong>{t(`${prefix}.title`)}</strong>
          <p className="muted">{t("pricing.plans.listDescription")}</p>
        </div>
        <Button
          onClick={() => onChange([...items, pricingListItem()])}
          type="button"
          variant="secondary"
        >
          {t(`${prefix}.add`)}
        </Button>
      </div>
      {items.length ? (
        <div className="pricing-admin-list-editor__items">
          {items.map((item, index) => (
            <div className="pricing-admin-list-editor__item" key={item.id}>
              <LocalizedField
                kind="textarea"
                label={t(`${prefix}.item`, { number: number(index + 1) })}
                onChange={(language, value) =>
                  onChange(
                    items.map((candidate) =>
                      candidate.id === item.id ? { ...candidate, [language]: value } : candidate
                    )
                  )
                }
                rows={2}
                value={item}
              />
              <Button
                onClick={() => onChange(items.filter((candidate) => candidate.id !== item.id))}
                type="button"
                variant="danger"
              >
                {t("common.actions.delete")}
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">{t(`${prefix}.empty`)}</p>
      )}
    </section>
  );
}

export function PricingPlanEditor({
  destinationData,
  destinationError,
  destinationLoading,
  editingId,
  form,
  modules,
  requestTypes,
  setForm
}: Readonly<{
  destinationData: CmsDestinationOptions | null;
  destinationError: string | null;
  destinationLoading: boolean;
  editingId: string | null;
  form: PricingPlanForm;
  modules: PricingModule[];
  requestTypes: PublicRequestType[];
  setForm: Dispatch<SetStateAction<PricingPlanForm>>;
}>) {
  const i18n = useAdminI18n();
  const { locale, t } = i18n;

  function updateLocalized(
    key: "name" | "description" | "ctaLabel",
    language: "ar" | "en",
    value: string
  ) {
    setForm((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  }

  return (
    <section aria-label={t("pricing.plans.editor.aria")} className="panel pricing-admin-editor">
      <div className="grid cols-2">
        <Field hint={t("pricing.plans.fields.keyHint")} label={t("pricing.plans.fields.key")}>
          <TextInput
            dir="ltr"
            disabled={Boolean(editingId)}
            onChange={(event) => setForm({ ...form, key: event.target.value })}
            pattern="[a-z0-9][a-z0-9_-]+"
            required
            value={form.key}
          />
        </Field>
        <Field label={t("pricing.plans.fields.status")}>
          <SelectInput
            onChange={(event) =>
              setForm({ ...form, status: event.target.value as PricingPlanForm["status"] })
            }
            value={form.status}
          >
            <option value="DRAFT">{formatAdminDomainLabel("status.DRAFT", i18n)}</option>
            <option value="PUBLISHED">{formatAdminDomainLabel("status.PUBLISHED", i18n)}</option>
            <option value="ARCHIVED">{formatAdminDomainLabel("status.ARCHIVED", i18n)}</option>
          </SelectInput>
        </Field>
      </div>

      <LocalizedField
        label={t("pricing.plans.fields.name")}
        onChange={(language, value) => updateLocalized("name", language, value)}
        required
        value={form.name}
      />
      <LocalizedField
        kind="formattedText"
        maxLength={1000}
        label={t("pricing.plans.fields.description")}
        onChange={(language, value) => updateLocalized("description", language, value)}
        value={form.description}
      />

      <div className="grid cols-2">
        <Field label={t("pricing.plans.fields.ordering")}>
          <TextInput
            dir="ltr"
            min="0"
            onChange={(event) => setForm({ ...form, ordering: event.target.value })}
            type="number"
            value={form.ordering}
          />
        </Field>
        <label className="pricing-admin-checkbox">
          <input
            checked={form.isMostPopular}
            onChange={(event) => setForm({ ...form, isMostPopular: event.target.checked })}
            type="checkbox"
          />
          {t("pricing.plans.mostPopularToggle")}
        </label>
      </div>
      <PricingModeFields form={form} setForm={setForm} requestTypes={requestTypes} />
      {form.pricingType !== "REQUEST_QUOTE" || form.showTrialButton ? (
        <fieldset className="pricing-admin-fieldset">
          <legend>{t("pricing.plans.section.action")}</legend>
          <LocalizedField
            label={t("pricing.plans.fields.ctaLabel")}
            onChange={(language, value) => updateLocalized("ctaLabel", language, value)}
            value={form.ctaLabel}
          />
          <CmsDestinationPicker
            allowedKinds={["external"]}
            error={destinationError}
            id="pricing-plan-cta"
            isLoading={destinationLoading}
            label={t("pricing.plans.fields.ctaDestination")}
            onChange={(destination) =>
              setForm((current) => ({
                ...current,
                ctaExternalLinkKey: destination.externalLinkKey
              }))
            }
            options={destinationData ?? { externalLinks: [], pages: [] }}
            value={{ externalLinkKey: form.ctaExternalLinkKey, link: "", pageId: "" }}
          />
        </fieldset>
      ) : null}

      <fieldset className="pricing-admin-fieldset">
        <legend>{t("pricing.plans.section.modules")}</legend>
        {modules.length ? (
          <div className="pricing-admin-module-grid">
            {modules.map((module) => (
              <label className="pricing-admin-checkbox" key={module.id}>
                <input
                  checked={form.moduleIds.includes(module.id)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      moduleIds: event.target.checked
                        ? [...form.moduleIds, module.id]
                        : form.moduleIds.filter((id) => id !== module.id)
                    })
                  }
                  type="checkbox"
                />
                <span>
                  <BidiIsolate kind="authored">
                    {(locale === "ar"
                      ? module.nameAr || module.nameEn
                      : module.nameEn || module.nameAr) || t("pricing.modules.nameMissing")}
                  </BidiIsolate>
                  <small>
                    <BidiIsolate kind="authored">
                      {locale === "ar" ? module.nameEn : module.nameAr}
                    </BidiIsolate>
                  </small>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="muted">{t("pricing.plans.modules.empty")}</p>
        )}
      </fieldset>

      <LocalizedListEditor
        items={form.features}
        kind="features"
        onChange={(features) => setForm({ ...form, features })}
      />
      <LocalizedListEditor
        items={form.limits}
        kind="limits"
        onChange={(limits) => setForm({ ...form, limits })}
      />
    </section>
  );
}
