import { useEffect, useState } from "react";
import { Field, SelectInput } from "../../../components/ui";
import { SortableItemCards } from "../../../components/widgets/sortable-item-cards";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { FeatureCategory } from "../../../lib/types";
import { localizedIdentityName } from "../page-builder-localization";
import type { WidgetEditorProps } from "./types";

type Props = Pick<WidgetEditorProps, "value" | "onChange">;

export function FeatureCategoryFilters(props: Props) {
  const { api, staff } = useAuth();
  const { t } = useOptionalAdminI18n();
  const canRead = hasPermission(staff, "features.read");
  const [categories, setCategories] = useState<FeatureCategory[] | "error" | null>(null);
  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void api
      .featureCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => {
        if (active) setCategories("error");
      });
    return () => {
      active = false;
    };
  }, [api, canRead]);
  if (!canRead || categories === "error") {
    return <small role="status">{t("widgets.featureFilters.unavailable")}</small>;
  }
  if (!categories) return <small role="status">{t("widgets.featureFilters.loading")}</small>;
  return <OrderedCategoryFields {...props} categories={categories} />;
}

export function OrderedCategoryFields({
  categories,
  value,
  onChange
}: Props & { categories: readonly FeatureCategory[] }) {
  const { locale, t } = useOptionalAdminI18n();
  const ids = value.config.filterCategoryIds;
  const selected = Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string")
    : [];
  const byId = new Map(categories.map((category) => [category.id, category]));
  const available = categories.filter(({ id }) => !selected.includes(id));
  const update = (next: string[]) =>
    onChange({ ...value, config: { ...value.config, filterCategoryIds: next } });

  return (
    <section className="stack" aria-label={t("widgets.featureFilters.title")}>
      <SortableItemCards
        items={selected.map((id) => ({ id }))}
        labels={{
          title: t("widgets.featureFilters.title"),
          description: t("widgets.featureFilters.hint"),
          item: t("common.cards.category"),
          empty: t("widgets.featureFilters.automatic")
        }}
        titleFor={({ id }) => {
          const category = byId.get(id);
          return category
            ? localizedIdentityName(category, locale)
            : t("widgets.featureFilters.missing");
        }}
        commit={(rows) => update(rows.map((row) => row.id))}
        footer={
          <Field label={t("widgets.featureFilters.add")}>
            <SelectInput
              disabled={!available.length}
              value=""
              onChange={({ target }) => {
                if (available.some(({ id }) => id === target.value))
                  update([...selected, target.value]);
              }}
            >
              <option value="" disabled>
                {t("content.features.selectCategory")}
              </option>
              {available.map((category) => (
                <option value={category.id} key={category.id}>
                  {localizedIdentityName(category, locale)}
                </option>
              ))}
            </SelectInput>
          </Field>
        }
      >
        {({ id }) => {
          const category = byId.get(id);
          return category ? (
            <bdi>{localizedIdentityName(category, locale === "ar" ? "en" : "ar")}</bdi>
          ) : (
            <small>{t("widgets.featureFilters.missing")}</small>
          );
        }}
      </SortableItemCards>
    </section>
  );
}
