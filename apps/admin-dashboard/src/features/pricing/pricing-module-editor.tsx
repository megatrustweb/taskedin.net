"use client";

import { LocalizedField } from "../../components/localized-field";
import { MediaPicker } from "../../components/media/media-picker";
import { Field, TextInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PricingModuleForm } from "./pricing-module-form";

export function PricingModuleEditor({
  form,
  setForm,
  canReadMedia
}: Readonly<{
  form: PricingModuleForm;
  setForm: (form: PricingModuleForm) => void;
  canReadMedia: boolean;
}>) {
  const { t } = useAdminI18n();
  return (
    <section className="panel pricing-admin-editor">
      <div className="grid cols-2">
        <LocalizedField
          required
          label={t("content.fieldGroups.name")}
          value={form.name}
          onChange={(language, value) =>
            setForm({ ...form, name: { ...form.name, [language]: value } })
          }
        />
        <Field label={t("pricing.modules.fields.ordering")}>
          <TextInput
            type="number"
            min="0"
            dir="ltr"
            value={form.ordering}
            onChange={(event) => setForm({ ...form, ordering: event.target.value })}
          />
        </Field>
        <LocalizedField
          label={t("pricing.modules.fields.tooltip")}
          kind="textarea"
          rows={3}
          value={form.tooltip}
          onChange={(language, value) =>
            setForm({ ...form, tooltip: { ...form.tooltip, [language]: value } })
          }
        />
        {canReadMedia ? (
          <MediaPicker
            label={t("pricing.modules.image")}
            value={form.iconMediaId}
            allowedCategories={["IMAGE", "ICON", "LOGO"]}
            onChange={(iconMediaId) => setForm({ ...form, iconMediaId })}
          />
        ) : (
          <p className="muted">{t("pricing.modules.noMediaAccess")}</p>
        )}
      </div>
    </section>
  );
}
