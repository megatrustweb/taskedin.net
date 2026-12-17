"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { ManagedExternalLinkFieldView } from "../../../../components/cta/managed-external-link-field";
import {
  useCmsDestinationOptions,
  type CmsExternalLinkDestinationOption
} from "../../../../components/cta/use-cms-destination-options";
import { Button, Field, SelectInput } from "../../../../components/ui";
import { SortableItemCards } from "../../../../components/widgets/sortable-item-cards";
import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../../lib/auth-context";
import { hasPermission } from "../../../../lib/rbac";
import type { FAQCategory, JsonObject } from "../../../../lib/types";
import { localizedIdentityName } from "../../page-builder-localization";
import type { WidgetEditorProps } from "../types";

type OptionProps = Readonly<{
  error?: string;
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}>;

export function BillingPeriodField({ error, id, label, value, onChange }: OptionProps) {
  const { t } = useOptionalAdminI18n();
  return (
    <Field error={error} htmlFor={id} label={label}>
      <SelectInput
        id={id}
        value={value === "yearly" ? value : "monthly"}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="monthly">{t("widgets.pricing.monthly")}</option>
        <option value="yearly">{t("widgets.pricing.yearly")}</option>
      </SelectInput>
    </Field>
  );
}

export function FaqCategoryField({ error, id, label, value, onChange }: OptionProps) {
  const { api, staff } = useAuth();
  const { locale, t } = useOptionalAdminI18n();
  const canRead = hasPermission(staff, "pages.read");
  const [categories, setCategories] = useState<FAQCategory[] | null | "error">(null);
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void api
      .contentList<FAQCategory>("faq-categories")
      .then((items) => {
        if (active) setCategories(items.filter((item) => item.isActive));
      })
      .catch(() => {
        if (active) setCategories("error");
      });
    return () => {
      active = false;
    };
  }, [api, canRead]);
  const options = Array.isArray(categories) ? categories : [];
  const unavailable = !canRead || categories === "error";
  return (
    <Field error={error} htmlFor={id} label={label}>
      <SelectInput
        id={id}
        disabled={!options.length}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {!options.some((category) => category.key === value) && (
          <option value={value} disabled>
            {value || t("widgets.featureFilters.missing")}
          </option>
        )}
        {options.map((category) => (
          <option key={category.id} value={category.key}>
            {localizedIdentityName(category, locale)}
          </option>
        ))}
      </SelectInput>
      {unavailable || categories === null ? (
        <small role="status">
          {t(unavailable ? "widgets.featureFilters.unavailable" : "widgets.featureFilters.loading")}
        </small>
      ) : null}
    </Field>
  );
}

type ContactProps = Pick<WidgetEditorProps, "value" | "onChange">;
export function ContactLinksField(props: ContactProps) {
  const { api } = useAuth();
  const options = useCmsDestinationOptions(api);
  const { t } = useOptionalAdminI18n();
  if (options.error || !options.data)
    return <small role="status">{options.error ?? t("common.cta.loadingLinks")}</small>;
  return <ContactLinksView {...props} links={options.data.externalLinks} />;
}

export function availableSocialLinks<T extends { key: string }>(
  links: readonly T[],
  selected: readonly string[]
) {
  return links.filter((link) => !selected.includes(link.key));
}

export function ContactLinksView({
  links,
  value,
  onChange
}: ContactProps & { links: readonly CmsExternalLinkDestinationOption[] }) {
  const { locale, t } = useOptionalAdminI18n();
  const { supportExternalLinkKey, socialExternalLinkKeys } = value.config;
  const support = typeof supportExternalLinkKey === "string" ? supportExternalLinkKey : "";
  const selected = Array.isArray(socialExternalLinkKeys)
    ? socialExternalLinkKeys.filter((key): key is string => typeof key === "string")
    : [];
  const available = links.filter((link) => link.type === "SOCIAL" && link.status === "ACTIVE");
  const update = (patch: JsonObject) =>
    onChange({ ...value, config: { ...value.config, ...patch } });
  const reorder = (next: string[]) => update({ socialExternalLinkKeys: next });
  const nameFor = (key: string) => {
    const link = available.find((link) => link.key === key);
    return link
      ? (locale === "ar" ? link.labelAr : link.labelEn) || key
      : t("widgets.contact.unavailableLink", { key });
  };
  return (
    <div className="stack">
      <ManagedExternalLinkFieldView
        id="widget-supportExternalLinkKey"
        label={t("widgets.field.supportExternalLinkKey")}
        externalLinkTypes={["APP_SUPPORT_FORM", "OTHER"]}
        links={links}
        value={support}
        onChange={(key) => update({ supportExternalLinkKey: key })}
      />
      {support && !links.some((link) => link.key === support && link.status === "ACTIVE") ? (
        <div className="row">
          <small>{t("widgets.contact.unavailableLink", { key: support })}</small>
          <Button
            variant="secondary"
            type="button"
            aria-label={t("widgets.actions.removeNamed", { name: support })}
            onClick={() => update({ supportExternalLinkKey: "" })}
          >
            <X aria-hidden size={16} />
          </Button>
        </div>
      ) : null}
      <SortableItemCards
        items={selected.map((id) => ({ id }))}
        labels={{ title: t("widgets.field.socialExternalLinkKeys"), item: t("common.cards.link") }}
        titleFor={({ id }) => nameFor(id)}
        commit={(rows) => reorder(rows.map((row) => row.id))}
        footer={
          <ManagedExternalLinkFieldView
            id="widget-socialExternalLinkKeys"
            label={t("widgets.field.socialExternalLinkKeys")}
            externalLinkTypes={["SOCIAL"]}
            links={availableSocialLinks(available, selected)}
            value=""
            onChange={(key) => {
              if (key && !selected.includes(key)) reorder([...selected, key]);
            }}
          />
        }
      >
        {({ id }) => <bdi>{id}</bdi>}
      </SortableItemCards>
    </div>
  );
}
