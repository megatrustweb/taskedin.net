import {
  itemValue,
  type AdminItem,
  type CollectionConfig
} from "../../../components/admin/collection-manager-config";
import { filterCollectionItems } from "../../../components/admin/collection-manager-table";
import type { AdminTableSort } from "../../../components/data-table/admin-data-table";

export type TaxonomyUsageFilter = "all" | "used" | "unused";
export type TaxonomyRelation = "features" | "posts";

export function taxonomyUsage(item: AdminItem, relation: TaxonomyRelation) {
  const count = itemValue(item, `_count.${relation}`);
  return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : null;
}

export function taxonomyRows(
  config: CollectionConfig,
  items: readonly AdminItem[],
  relation: TaxonomyRelation,
  search: string,
  usage: TaxonomyUsageFilter,
  sort: AdminTableSort,
  locale: "ar" | "en"
) {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const direction = sort.direction === "ascending" ? 1 : -1;
  const localeSuffix = locale === "ar" ? "Ar" : "En";
  const sortField =
    {
      name: `name${localeSuffix}`,
      slug: `slug${localeSuffix}`,
      updated: "updatedAt"
    }[sort.columnId] ?? sort.columnId;
  return filterCollectionItems(config, items, search, "")
    .filter((item) => {
      if (usage === "all") return true;
      const count = taxonomyUsage(item, relation);
      return count !== null && (usage === "used" ? count > 0 : count === 0);
    })
    .sort((a, b) => {
      const left = sort.columnId === "usage" ? taxonomyUsage(a, relation) : itemValue(a, sortField);
      const right =
        sort.columnId === "usage" ? taxonomyUsage(b, relation) : itemValue(b, sortField);
      if (left == null || right == null) return Number(left == null) - Number(right == null);
      const difference =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : collator.compare(String(left), String(right));
      return direction * difference;
    });
}
