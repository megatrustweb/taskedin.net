import {
  odooRouteSchema,
  type OdooSettingsInput,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge, Field, SelectInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./odoo.module.css";

export interface FieldsProps {
  form: OdooSettingsInput;
  onChange: (next: OdooSettingsInput) => void;
  disabled: boolean;
}

export function OdooSummary({ saved }: Readonly<{ saved: OdooSettingsView }>) {
  const { t, list, number } = useOptionalAdminI18n();
  const live = saved.mode === "LIVE";
  const disabled = saved.mode === "DISABLED";
  const active = live ? saved.liveActive === true : !disabled && saved.enabled;
  const statusLabel = live
    ? active
      ? "odoo.settings.liveOn"
      : "odoo.settings.liveOff"
    : disabled
      ? "odoo.settings.disabled"
      : active
        ? "odoo.settings.active"
        : "odoo.settings.inactive";
  const hint = live
    ? active
      ? "odoo.settings.liveOnHint"
      : "odoo.settings.liveOffHint"
    : disabled
      ? "odoo.settings.disabledHint"
      : "odoo.settings.safety";
  return (
    <section className={`panel ${styles.summary}`}>
      <div>
        <Badge tone={active ? "green" : "neutral"}>{t(statusLabel)}</Badge>
        <span className="muted">{t(hint)}</span>
      </div>
      <div>
        <strong>{t("odoo.settings.savedRoutes")}</strong>
        <span>
          {saved.routes.length
            ? list(saved.routes.map((route) => t(`odoo.settings.route.${route}`)))
            : t("odoo.settings.noRoutes")}
        </span>
        {saved.routes.includes("popup_lead") && (
          <span className="muted">
            {saved.popupCampaignIds?.length
              ? t("odoo.campaigns.count", { count: number(saved.popupCampaignIds.length) })
              : t("odoo.campaigns.all")}
          </span>
        )}
      </div>
      <div>
        <strong>{t("odoo.delivery.duplicates")}</strong>
        <span>
          {t("odoo.delivery.window", {
            minutes: number(saved.dedupeMinutes ?? 5),
            hours: number(saved.repeatHours ?? 24)
          })}
        </span>
      </div>
    </section>
  );
}

export function RoutingFields({
  form,
  onChange,
  disabled,
  available,
  liveActive = false
}: Readonly<FieldsProps & { available: boolean; liveActive?: boolean }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <section className={`panel ${styles.section}`}>
      {(available || form.enabled) && (
        <label className={styles.check}>
          <input
            type="checkbox"
            disabled={disabled || (!available && !form.enabled)}
            checked={form.enabled}
            onChange={(e) => onChange({ ...form, enabled: e.target.checked })}
          />
          <strong>{t("odoo.settings.enabled")}</strong>
        </label>
      )}
      <fieldset className={styles.group} disabled={disabled} aria-describedby="routes-help">
        <legend>{t("odoo.settings.routes")}</legend>
        <div className={styles.choices}>
          {odooRouteSchema.options.map((route) => (
            <label className={styles.check} key={route}>
              <input
                type="checkbox"
                checked={form.routes.includes(route)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  const routes = odooRouteSchema.options.filter((item) =>
                    item === route ? checked : form.routes.includes(item)
                  );
                  onChange({ ...form, routes });
                }}
              />
              {t(`odoo.settings.route.${route}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="muted" id="routes-help">
        {t("odoo.settings.routesHint")}
      </p>
      {(form.enabled || liveActive) && !form.routes.length && (
        <div role="alert" className="notice">
          {t(liveActive ? "odoo.settings.liveValidation" : "odoo.settings.validation")}
        </div>
      )}
    </section>
  );
}

const optional = [
  ["includeCompany", "partner_name"],
  ["includeCity", "city"],
  ["includeCountry", "description"]
] as const;

export function MappingFields({ form, onChange, disabled }: Readonly<FieldsProps>) {
  const { t } = useOptionalAdminI18n();
  const { mapping } = form;
  return (
    <section className={`panel ${styles.section}`}>
      <h2>{t("odoo.mapping.title")}</h2>
      <Field label={t("odoo.mapping.phoneField")} hint={t("odoo.mapping.description")}>
        <SelectInput
          disabled={disabled}
          value={mapping.phoneField}
          onChange={(e) =>
            onChange({
              ...form,
              mapping: {
                ...mapping,
                phoneField: e.target.value === "mobile" ? "mobile" : "phone"
              }
            })
          }
        >
          <option value="phone">{t("odoo.mapping.phone")} (phone)</option>
          <option value="mobile">{t("odoo.mapping.mobile")} (mobile)</option>
        </SelectInput>
      </Field>
      <fieldset className={styles.group} disabled={disabled}>
        <legend>{t("odoo.mapping.optional")}</legend>
        <div className={styles.optional}>
          {optional.map(([key, field]) => (
            <label className={styles.check} key={key}>
              <input
                type="checkbox"
                checked={mapping[key]}
                onChange={(e) =>
                  onChange({ ...form, mapping: { ...mapping, [key]: e.target.checked } })
                }
              />
              {t(`odoo.mapping.${key}`)}
              <BidiIsolate kind="technical">{field}</BidiIsolate>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

export function StandardLeadFields() {
  const { t } = useOptionalAdminI18n();
  return (
    <section className={`panel ${styles.section}`}>
      <h2>{t("odoo.mapping.fixed")}</h2>
      <dl className={styles.mapping}>
        {(["name", "contact_name", "email_from", "description", "type"] as const).map((field) => (
          <div key={field}>
            <dt>
              {t(
                field === "description" ? "odoo.mapping.descriptionField" : `odoo.mapping.${field}`
              )}
            </dt>
            <dd>
              <BidiIsolate kind="technical">{field}</BidiIsolate>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
