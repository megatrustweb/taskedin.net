import { useState } from "react";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Button, Field, SelectInput, TextInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import type { Campaign } from "./api";
import type { FieldsProps } from "./odoo-settings-fields";
import { useOdooRead } from "./use-odoo-read";
import styles from "./odoo.module.css";

type ScopeProps = FieldsProps & { limited: boolean; onLimit: (limited: boolean) => void };

export function CampaignSettings(props: Readonly<ScopeProps>) {
  const { t } = useOptionalAdminI18n();
  return (
    <section className={`panel ${styles.section}`}>
      <h2>{t("odoo.campaigns.title")}</h2>
      <Field label={t("odoo.campaigns.scope")}>
        <SelectInput
          name="popupCampaignScope"
          disabled={props.disabled}
          value={props.limited ? "selected" : "all"}
          onChange={(e) => props.onLimit(e.target.value === "selected")}
        >
          <option value="all">{t("odoo.campaigns.all")}</option>
          <option value="selected">{t("odoo.campaigns.selected")}</option>
        </SelectInput>
      </Field>
      {props.limited ? (
        <LoadCampaigns {...props} />
      ) : (
        <p className="muted">{t("odoo.campaigns.allHint")}</p>
      )}
    </section>
  );
}

function LoadCampaigns(props: Readonly<FieldsProps>) {
  const { api } = useAuth();
  const { t } = useOptionalAdminI18n();
  const { data, error, reload } = useOdooRead(api.odoo.campaigns);
  if (error)
    return (
      <div className={styles.column} role="alert">
        <span>{t("odoo.campaigns.failed")}</span>
        <Button type="button" variant="secondary" onClick={reload}>
          {t("common.actions.retry")}
        </Button>
      </div>
    );
  if (!data) return <p role="status">{t("common.loading.default")}</p>;
  return <CampaignChoices {...props} campaigns={data.items} />;
}

export function CampaignChoices({
  campaigns,
  form,
  disabled,
  onChange
}: Readonly<FieldsProps & { campaigns: Campaign[] }>) {
  const { t, number, locale } = useOptionalAdminI18n();
  const [query, setQuery] = useState("");
  const selected = form.popupCampaignIds ?? [];
  const ids = new Set(campaigns.map((item) => item.id));
  const missing = selected.filter((id) => !ids.has(id));
  const search = query.trim().toLocaleLowerCase(locale);
  const visible = campaigns.filter((item) => item.name.toLocaleLowerCase(locale).includes(search));
  const choose = (id: string, enabled: boolean) =>
    onChange({
      ...form,
      popupCampaignIds: enabled ? [...selected, id] : selected.filter((item) => item !== id)
    });
  return (
    <fieldset className={styles.group} disabled={disabled}>
      <legend>{t("odoo.campaigns.count", { count: number(selected.length) })}</legend>
      <div className={styles.column}>
        {campaigns.length > 6 && (
          <Field label={t("odoo.campaigns.search")}>
            <TextInput
              type="search"
              maxLength={128}
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Field>
        )}
        <div className={styles.campaigns}>
          {missing.map((id) => (
            <label key={id} className={styles.check}>
              <input type="checkbox" checked onChange={() => choose(id, false)} />
              {t("odoo.campaigns.missing")} <BidiIsolate kind="technical">{id}</BidiIsolate>
            </label>
          ))}
          {visible.map(({ id, name }) => (
            <label key={id} className={styles.check}>
              <input
                type="checkbox"
                value={id}
                name="popupCampaignIds"
                checked={selected.includes(id)}
                disabled={selected.length >= 100 && !selected.includes(id)}
                onChange={(e) => choose(id, e.target.checked)}
              />
              <bdi dir="auto">{name}</bdi>
            </label>
          ))}
          {!visible.length && (
            <p className="muted">{t(search ? "odoo.campaigns.noMatch" : "odoo.campaigns.empty")}</p>
          )}
        </div>
        {!selected.length && (
          <p role="alert" className="notice">
            {t("odoo.campaigns.required")}
          </p>
        )}
        {selected.length >= 100 && (
          <p role="status" className="notice">
            {t("odoo.campaigns.limit")}
          </p>
        )}
      </div>
    </fieldset>
  );
}
