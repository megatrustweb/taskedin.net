"use client";

import { useEffect, useState } from "react";
import { localizedPageValue } from "../../../components/pages/page-localization";
import type { EditorialTaxonomyFilters } from "../../../components/pages/pages-query";
import { Field, FilterSelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { BlogCategory } from "../../../lib/types";
import type { EditorialScope } from "./editorial-paths";

export function EditorialPageFilters({
  scope,
  categoryId,
  tagId,
  onChange
}: Readonly<
  EditorialTaxonomyFilters & {
    scope: EditorialScope;
    onChange: (filters: EditorialTaxonomyFilters) => void;
  }
>) {
  const { api } = useAuth();
  const { locale, t } = useAdminI18n();
  const [options, setOptions] = useState<{ categories: BlogCategory[]; tags: BlogCategory[] }>();
  const [failed, setFailed] = useState(false);
  const isBlog = scope === "blogs";

  useEffect(() => {
    let active = true;
    void Promise.all([
      isBlog ? api.blogCategories() : api.featureCategories(),
      isBlog ? api.blogTags() : Promise.resolve([])
    ])
      .then(([categories, tags]) => {
        if (active) setOptions({ categories, tags });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [api, isBlog]);

  function taxonomyOptions(items: BlogCategory[] | undefined, selected?: string) {
    const fallback = t("common.values.unavailable");
    return (
      <>
        {selected && !items?.some(({ id }) => id === selected) ? (
          <option value={selected}>
            {items || failed ? fallback : t("common.loading.default")}
          </option>
        ) : null}
        {items?.map(({ id, nameAr, nameEn }) => (
          <option key={id} value={id}>
            {localizedPageValue(locale, { ar: nameAr, en: nameEn }, fallback)}
          </option>
        ))}
      </>
    );
  }

  return (
    <>
      <Field className="filter-select-field" label={t("pages.filters.category")}>
        <FilterSelectInput
          disabled={!options && !categoryId}
          onChange={(event) => onChange({ categoryId: event.target.value })}
          value={categoryId ?? ""}
        >
          <option value="">{t("pages.filters.allCategories")}</option>
          {taxonomyOptions(options?.categories, categoryId)}
        </FilterSelectInput>
      </Field>
      {isBlog ? (
        <Field className="filter-select-field" label={t("pages.filters.tag")}>
          <FilterSelectInput
            disabled={!options && !tagId}
            onChange={(event) => onChange({ tagId: event.target.value })}
            value={tagId ?? ""}
          >
            <option value="">{t("pages.filters.allTags")}</option>
            {taxonomyOptions(options?.tags, tagId)}
          </FilterSelectInput>
        </Field>
      ) : null}
      {failed ? <span role="status">{t("pages.errors.loadTaxonomyFilters")}</span> : null}
    </>
  );
}
