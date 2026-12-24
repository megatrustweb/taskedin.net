import { useMemo } from "react";
import {
  localizedPageValue,
  localizedTemplateName
} from "../../../components/pages/page-localization";
import type { PagesQueryState } from "../../../components/pages/pages-query";
import { Field, FilterSelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../../lib/types";
import type { TemplateSummary } from "../types";

type StructureFilters = Pick<PagesQueryState, "templateId" | "parentId">;
export type SourceTemplateOption = Pick<TemplateSummary, "id" | "nameAr" | "nameEn">;

export function PageStructureFilters({
  templateId,
  parentId,
  templates,
  pageOptions,
  onChange
}: Readonly<
  StructureFilters & {
    templates: readonly SourceTemplateOption[];
    pageOptions?: readonly CmsPage[];
    onChange: (filters: Partial<StructureFilters>) => void;
  }
>) {
  const { locale, t } = useAdminI18n();
  const parentOptions = useMemo(() => pageOptions?.filter((page) => !page.parentId), [pageOptions]);
  return (
    <>
      <Field className="filter-select-field" label={t("pages.filters.template")}>
        <FilterSelectInput
          onChange={(event) => onChange({ templateId: event.target.value })}
          value={templateId}
        >
          <option value="">{t("pages.filters.allTemplates")}</option>
          {templateId && !templates.some(({ id }) => id === templateId) ? (
            <option value={templateId}>{t("pages.form.template.unavailable")}</option>
          ) : null}
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {localizedTemplateName(locale, template, t("pages.form.template.unavailable"))}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
      {parentOptions && (
        <Field className="filter-select-field" label={t("pages.filters.parent")}>
          <FilterSelectInput
            onChange={(event) => onChange({ parentId: event.target.value })}
            value={parentId}
          >
            <option value="">{t("pages.filters.allParents")}</option>
            {parentOptions.map((page) => (
              <option key={page.id} value={page.id}>
                {localizedPageValue(
                  locale,
                  { ar: page.titleAr, en: page.titleEn },
                  t("common.values.unavailable")
                )}
              </option>
            ))}
          </FilterSelectInput>
        </Field>
      )}
    </>
  );
}
