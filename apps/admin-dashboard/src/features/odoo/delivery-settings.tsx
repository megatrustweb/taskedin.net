import { useId } from "react";
import { Field, TextInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { FieldsProps } from "./odoo-settings-fields";
import styles from "./odoo.module.css";

const limits = {
  dedupeMinutes: { min: 0, max: 60, fallback: 5 },
  repeatHours: { min: 0, max: 168, fallback: 24 },
  maxAttempts: { min: 1, max: 10, fallback: null },
  backoffMs: { min: 1, max: 300000, fallback: null }
} as const;

type Setting = keyof typeof limits;
function DeliveryField({
  name,
  form,
  disabled,
  onChange
}: Readonly<FieldsProps & { name: Setting }>) {
  const { t, number } = useOptionalAdminI18n();
  const id = useId();
  const { min, max, fallback } = limits[name];
  const current = form[name] ?? fallback;
  const valid = current === null || (Number.isInteger(current) && current >= min && current <= max);
  const range = t("odoo.delivery.range", { min: number(min), max: number(max) });
  return (
    <Field
      label={t(`odoo.delivery.${name}`)}
      error={!valid ? range : undefined}
      errorId={id}
      hint={range}
    >
      <TextInput
        type="number"
        dir="ltr"
        inputMode="numeric"
        name={name}
        min={min}
        max={max}
        step={1}
        disabled={disabled}
        required={fallback !== null}
        aria-invalid={!valid || undefined}
        aria-describedby={!valid ? id : undefined}
        value={current !== null && Number.isFinite(current) ? current : ""}
        placeholder={fallback === null ? t("odoo.delivery.default") : undefined}
        onChange={({ currentTarget: input }) =>
          onChange({
            ...form,
            [name]:
              input.value === "" && fallback === null && !input.validity.badInput
                ? null
                : input.valueAsNumber
          })
        }
      />
    </Field>
  );
}

export function DeliverySettings(props: Readonly<FieldsProps>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.panels}>
      <section className={`panel ${styles.section}`}>
        <h2>{t("odoo.delivery.duplicates")}</h2>
        <p className="muted">{t("odoo.delivery.match")}</p>
        <DeliveryField {...props} name="dedupeMinutes" />
        <p className="muted">{t("odoo.delivery.suppress")}</p>
        <DeliveryField {...props} name="repeatHours" />
        <p className="muted">{t("odoo.delivery.repeat")}</p>
      </section>
      <section className={`panel ${styles.section}`}>
        <h2>{t("odoo.delivery.retries")}</h2>
        <p className="muted">{t("odoo.delivery.retryHint")}</p>
        <DeliveryField {...props} name="maxAttempts" />
        <DeliveryField {...props} name="backoffMs" />
        <p className="muted">{t("odoo.delivery.reset")}</p>
      </section>
    </div>
  );
}
