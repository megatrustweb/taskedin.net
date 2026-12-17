import { resolvePricingComparisonValues } from "@taskedin/shared-types-validation";
import type { AdminTableSort } from "../../components/data-table/admin-data-table";
import type { PricingComparisonRow, PricingModule, PricingPlan } from "../../lib/types";
import type { PricingData, PricingKind } from "./use-pricing-data";

interface RowBase {
  id: string;
  createdAt: string;
  updatedAt: string;
  ordering: number;
}
export interface PricingTableRow extends RowBase {
  nameAr: string;
  nameEn: string;
  plan?: PricingPlan;
  module?: PricingModule;
  usage: PricingPlan[];
  comparison?: ReturnType<typeof resolvePricingComparisonValues>["data"];
}

function rowDates(item: PricingPlan | PricingModule | PricingComparisonRow) {
  const { id, createdAt, updatedAt, ordering } = item;
  return { id, createdAt, updatedAt, ordering };
}

export function pricingRows(kind: PricingKind, data: PricingData): PricingTableRow[] {
  if (kind === "plans")
    return data.plans.map((plan) => ({
      ...rowDates(plan),
      nameAr: plan.nameAr,
      nameEn: plan.nameEn,
      plan,
      usage: []
    }));
  if (kind === "modules") {
    const usage = new Map<string, PricingPlan[]>();
    for (const plan of data.plans) {
      for (const { pricingModule } of plan.modules ?? []) {
        const linked = usage.get(pricingModule.id) ?? [];
        linked.push(plan);
        usage.set(pricingModule.id, linked);
      }
    }
    return data.modules.map((item) => ({
      ...rowDates(item),
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      module: item,
      usage: usage.get(item.id) ?? []
    }));
  }
  return data.comparisons.map((item) => ({
    ...rowDates(item),
    nameAr: item.labelAr,
    nameEn: item.labelEn,
    usage: [],
    comparison: resolvePricingComparisonValues(item.values).data
  }));
}

export const emptyFilters = { query: "", pricingType: "", status: "", usage: "", group: "" };

export function localizedName(
  item: Pick<PricingTableRow, "nameAr" | "nameEn">,
  locale: "ar" | "en"
) {
  return locale === "ar" ? item.nameAr : item.nameEn;
}

function sortValue(row: PricingTableRow, columnId: string, locale: "ar" | "en") {
  switch (columnId) {
    case "name":
      return localizedName(row, locale);
    case "pricingType":
      return row.plan?.pricingType ?? "";
    case "status":
      return row.plan?.status ?? "";
    case "modules":
      return row.plan?.modules?.length ?? 0;
    case "usage":
      return row.usage.length;
    case "group":
      return row.comparison?.group.ordering ?? 0;
    case "updated":
      return row.updatedAt;
    default:
      return row.ordering;
  }
}

export function visiblePricingRows(
  items: PricingTableRow[],
  filters: typeof emptyFilters,
  sort: AdminTableSort,
  locale: "ar" | "en"
) {
  const query = filters.query.trim().toLowerCase();
  return items
    .filter((row) => {
      const { plan, module, comparison } = row;
      if (filters.pricingType && filters.pricingType !== plan?.pricingType) return false;
      if (filters.status && filters.status !== plan?.status) return false;
      if (filters.group && filters.group !== comparison?.group.key) return false;
      if (filters.usage && (filters.usage === "used") !== Boolean(row.usage.length)) return false;
      return (
        !query ||
        [
          row.nameAr,
          row.nameEn,
          plan?.key,
          module?.tooltipAr,
          module?.tooltipEn,
          comparison?.group.key,
          comparison?.group.labelAr,
          comparison?.group.labelEn
        ].some((field) => field?.toLowerCase().includes(query))
      );
    })
    .sort((a, b) => {
      const left = sortValue(a, sort.columnId, locale);
      const right = sortValue(b, sort.columnId, locale);
      const difference =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), locale, { numeric: true });
      return (sort.direction === "ascending" ? difference : -difference) || a.ordering - b.ordering;
    });
}
