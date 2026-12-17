import {
  odooRouteSchema,
  type OdooSettingsInput,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge, Field, SelectInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./odoo.module.css";

interface FieldsProps {
  form: OdooSettingsInput;
  onChange: (next: OdooSettingsInput) => void;
  disabled: boolean;
}

export function OdooSummary({ saved }: Readonly<{ saved: OdooSettingsView }>) {
  const { t, list } = useOptionalAdminI18n();
  const available = saved.mode === "SIMULATION";
  const active = available && saved.enabled;
  return (
    <section className="panel">
      <div className="row">
        <Badge tone={active ? "green" : "neutral"}>
          {t(
            !available
              ? "odoo.settings.disabled"
              : active
                ? "odoo.settings.active"
                : "odoo.settings.inactive"
          )}
        </Badge>
        <span>{t("odoo.settings.safety")}</span>
      </div>
      {!available && <div className="notice">{t("odoo.settings.disabledHint")}</div>}
      <div className="row">
        <strong>{t("odoo.settings.savedRoutes")}</strong>
        <span>
          {saved.routes.length
            ? list(saved.routes.map((route) => t(`odoo.settings.route.${route}`)))
            : t("odoo.settings.noRoutes")}
        </span>
      </div>
    </section>
  );
}

export function RoutingFields({
  form,
  onChange,
  disabled,
  available
}: Readonly<FieldsProps & { available: boolean }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <section className="panel">
      <label className={styles.check}>
        <input
          type="checkbox"
          disabled={disabled || (!available && !form.enabled)}
          checked={form.enabled}
          onChange={(e) => onChange({ ...form, enabled: e.target.checked })}
        />
        <strong>{t("odoo.settings.enabled")}</strong>
      </label>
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
      {form.enabled && !form.routes.length && (
        <div role="alert" className="notice">
          {t("odoo.settings.validation")}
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
    <>
      <section className="panel">
        <h2>{t("odoo.mapping.optional")}</h2>
        <Field label={t("odoo.mapping.phoneField")}>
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
        {optional.map(([key, field]) => (
          <label className={styles.check} key={key}>
            <input
              type="checkbox"
              disabled={disabled}
              checked={mapping[key]}
              onChange={(e) =>
                onChange({ ...form, mapping: { ...mapping, [key]: e.target.checked } })
              }
            />
            {t(`odoo.mapping.${key}`)}
            <BidiIsolate kind="technical">{field}</BidiIsolate>
          </label>
        ))}
      </section>
      <section className="panel">
        <h2>{t("odoo.mapping.fixed")}</h2>
        <dl className={styles.mapping}>
          {(["name", "contact_name", "email_from", "description", "type"] as const).map((field) => (
            <div key={field}>
              <dt>
                {t(
                  field === "description"
                    ? "odoo.mapping.descriptionField"
                    : `odoo.mapping.${field}`
                )}
              </dt>
              <dd>
                <BidiIsolate kind="technical">{field}</BidiIsolate>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
