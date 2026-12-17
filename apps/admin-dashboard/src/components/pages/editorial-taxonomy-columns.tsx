import type { ColumnDef } from "@tanstack/react-table";
import type { EditorialScope } from "../../features/page-builder/pages/editorial-paths";
import type { AdminTranslator } from "../../i18n/translator";
import type { CmsPage } from "../../lib/types";
import { Badge } from "../ui";
import { BilingualTableTitle } from "./bilingual-table-cells";
import { localizedPageValue } from "./page-localization";
import type { EditorialTaxonomyFilters } from "./pages-query";

export function editorialTaxonomyColumns(
  scope: EditorialScope,
  { locale, t }: AdminTranslator,
  onFilter?: (filters: EditorialTaxonomyFilters) => void
): ColumnDef<CmsPage, unknown>[] {
  const empty = t("content.values.notProvided");
  const columns: ColumnDef<CmsPage, unknown>[] = [
    {
      id: "category",
      header: t("pages.filters.category"),
      cell: ({ row }) => {
        const page = row.original;
        const category = scope === "features" ? page.feature?.category : page.blogPost?.category;
        if (!category) return <span className="muted">{empty}</span>;
        const title = (
          <BilingualTableTitle
            ar={category.nameAr || empty}
            en={category.nameEn || empty}
            locale={locale}
          />
        );
        return onFilter ? (
          <button
            aria-label={t("pages.filters.applyCategory", {
              name: localizedPageValue(locale, { ar: category.nameAr, en: category.nameEn }, empty)
            })}
            className="pages-table-category-filter"
            onClick={() => onFilter({ categoryId: category.id })}
            type="button"
          >
            {title}
          </button>
        ) : (
          title
        );
      }
    }
  ];
  if (scope === "blogs") {
    columns.push({
      id: "tags",
      header: t("pages.table.column.tags"),
      cell: ({ row }) => {
        const tags = row.original.blogPost?.tags;
        return tags?.length ? (
          <div className="pages-table-tags">
            {tags.map(({ tag }) => {
              const name = localizedPageValue(locale, { ar: tag.nameAr, en: tag.nameEn }, empty);
              return onFilter ? (
                <button
                  aria-label={t("pages.filters.applyTag", { name })}
                  className="badge pages-table-tag-filter"
                  key={tag.id}
                  onClick={() => onFilter({ tagId: tag.id })}
                  type="button"
                >
                  {name}
                </button>
              ) : (
                <Badge key={tag.id}>{name}</Badge>
              );
            })}
          </div>
        ) : (
          <span className="muted">{empty}</span>
        );
      }
    });
  }
  return columns;
}
