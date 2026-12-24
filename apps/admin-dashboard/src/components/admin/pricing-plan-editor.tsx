"use client";

import { NotebookText, MousePointerClick, Boxes } from "lucide-react";
import { EditorPanel } from "../editor-panel";
import type { Dispatch, SetStateAction } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { PricingModeFields } from "../../features/pricing/pricing-mode-fields";
import type { PricingModule, PublicRequestType } from "../../lib/types";
import { CmsDestinationPicker } from "../cta/cms-destination-picker";
import type { CmsDestinationOptions } from "../cta/use-cms-destination-options";
import { BidiIsolate } from "../bidi-isolate";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput, TextInput } from "../ui";
import { changeTrialVisibility, type PricingPlanForm } from "./pricing-plan-form";
import { PricingModuleIcon, type ModuleImages } from "../../features/pricing/pricing-module-icon";
import { PricingPlanListEditor } from "../../features/pricing/pricing-plan-list-editor";
import styles from "../../features/pricing/pricing-catalog.module.css";

export function PricingPlanEditor({
  destinationData,
  destinationError,
  destinationLoading,
  editingId,
  form,
  modules,
  images,
  requestTypes,
  setForm
}: Readonly<{
  destinationData: CmsDestinationOptions | null;
  destinationError: string | null;
  destinationLoading: boolean;
  editingId: string | null;
  form: PricingPlanForm;
  modules: PricingModule[];
  images?: ModuleImages;
  requestTypes: PublicRequestType[];
  setForm: Dispatch<SetStateAction<PricingPlanForm>>;
}>) {
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const quote = form.pricingType === "REQUEST_QUOTE";
  const trialField = quote ? "ctaLabel" : "trialLabel";
  const trialDestination = quote ? "ctaExternalLinkKey" : "trialExternalLinkKey";

  function updateLocalized(
    key: "name" | "description" | "ctaLabel" | "trialLabel",
    language: "ar" | "en",
    value: string
  ) {
    setForm((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  }

  return (
    <section
      aria-label={t("pricing.plans.editor.aria")}
      className={`pricing-admin-editor ${styles.planEditor}`}
    >
      <div className={styles.planColumns}>
        <div className={styles.planColumn}>
          <EditorPanel title={t("pricing.plans.detailsTitle")} icon={NotebookText}>
            <div className={styles.pair}>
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
                  <option value="PUBLISHED">
                    {formatAdminDomainLabel("status.PUBLISHED", i18n)}
                  </option>
                  <option value="ARCHIVED">
                    {formatAdminDomainLabel("status.ARCHIVED", i18n)}
                  </option>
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
              rows={3}
              label={t("pricing.plans.fields.description")}
              onChange={(language, value) => updateLocalized("description", language, value)}
              value={form.description}
            />

            <div className={styles.pair}>
              <Field label={t("pricing.plans.fields.ordering")}>
                <TextInput
                  dir="ltr"
                  min="0"
                  step="1"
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
          </EditorPanel>
          <PricingModeFields form={form} setForm={setForm} requestTypes={requestTypes} />
          <EditorPanel icon={MousePointerClick} title={t("pricing.plans.section.action")}>
            {!quote ? (
              <>
                <LocalizedField
                  maxLength={1000}
                  label={t("pricing.plans.fields.ctaLabel")}
                  onChange={(language, value) => updateLocalized("ctaLabel", language, value)}
                  value={form.ctaLabel}
                />
                <label className="pricing-admin-checkbox">
                  <input
                    type="checkbox"
                    checked={form.ctaContactPage}
                    onChange={(event) => setForm({ ...form, ctaContactPage: event.target.checked })}
                  />
                  {t("pricing.plans.fields.ctaContactPage")}
                </label>
              </>
            ) : null}
            {!quote && !form.ctaContactPage ? (
              <CmsDestinationPicker
                key="primary"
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
            ) : null}
            <label className="pricing-admin-checkbox">
              <input
                type="checkbox"
                checked={form.showTrialButton}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setForm((current) => changeTrialVisibility(current, checked));
                }}
              />
              {t("pricing.mode.showTrial")}
            </label>
            {form.showTrialButton && (
              <>
                <LocalizedField
                  maxLength={1000}
                  label={t("pricing.mode.trialLabel")}
                  hint={t("pricing.mode.trialHint")}
                  value={form[trialField]}
                  onChange={(language, next) => updateLocalized(trialField, language, next)}
                />
                <CmsDestinationPicker
                  key={trialDestination}
                  allowedKinds={["external"]}
                  error={destinationError}
                  id="pricing-plan-secondary"
                  isLoading={destinationLoading}
                  label={t("pricing.plans.fields.trialDestination")}
                  onChange={(destination) =>
                    setForm((current) => ({
                      ...current,
                      [trialDestination]: destination.externalLinkKey
                    }))
                  }
                  options={destinationData ?? { externalLinks: [], pages: [] }}
                  value={{ externalLinkKey: form[trialDestination], link: "", pageId: "" }}
                />
              </>
            )}
          </EditorPanel>
        </div>
        <div className={styles.planColumn}>
          <EditorPanel title={t("pricing.plans.section.modules")} icon={Boxes}>
            {modules.length ? (
              <>
                <p className={styles.help}>
                  {t("pricing.plans.selected", { count: i18n.number(form.moduleIds.length) })}
                </p>
                <div className={styles.modules}>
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
                      <PricingModuleIcon item={module} images={images} />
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
              </>
            ) : (
              <p className="muted">{t("pricing.plans.modules.empty")}</p>
            )}
          </EditorPanel>

          <PricingPlanListEditor
            images={images}
            items={form.features}
            kind="features"
            onChange={(features) => setForm({ ...form, features })}
          />
          <PricingPlanListEditor
            items={form.limits}
            kind="limits"
            onChange={(limits) => setForm({ ...form, limits })}
          />
        </div>
      </div>
    </section>
  );
}
