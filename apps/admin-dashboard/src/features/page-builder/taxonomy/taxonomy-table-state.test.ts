import { describe, expect, it } from "vitest";
import type { AdminItem } from "../../../components/admin/collection-manager-config";
import { blogCategoryConfig } from "../../../lib/collection-configs";
import { taxonomyRows, taxonomyUsage } from "./taxonomy-table-state";

const rows: AdminItem[] = [
  {
    id: "first",
    nameAr: "التعاون",
    nameEn: "Topic 10",
    slugAr: "التعاون",
    slugEn: "team",
    ordering: 10,
    _count: { posts: 3 }
  },
  {
    id: "second",
    nameAr: "التقارير",
    nameEn: "Topic 2",
    slugAr: "قوائم",
    slugEn: "reports",
    ordering: 2,
    _count: { posts: 0 }
  },
  { id: "unknown", nameAr: "الحساب", nameEn: "Account", ordering: 0 }
];

function visible(
  search: string,
  usage: "all" | "used" | "unused",
  columnId: string,
  direction: "ascending" | "descending" = "ascending",
  locale: "ar" | "en" = "en"
) {
  return taxonomyRows(
    blogCategoryConfig,
    rows,
    "posts",
    search,
    usage,
    { columnId, direction },
    locale
  ).map(({ id }) => id);
}

describe("taxonomy table", () => {
  it("searches both languages and both slugs", () => {
    expect(visible("قوائم", "all", "ordering")).toEqual(["second"]);
    expect(visible("TEAM", "all", "ordering")).toEqual(["first"]);
    expect(visible("التعاون", "all", "ordering")).toEqual(["first"]);
  });

  it("filters by usage and never treats missing counts as unused", () => {
    expect(visible("", "used", "ordering")).toEqual(["first"]);
    expect(visible("", "unused", "ordering")).toEqual(["second"]);
    expect(taxonomyUsage(rows[2]!, "posts")).toBeNull();
  });

  it("sorts translated strings naturally and orders numeric fields numerically", () => {
    expect(visible("topic", "all", "name")).toEqual(["second", "first"]);
    expect(visible("topic", "all", "name", "ascending", "ar")).toEqual(["first", "second"]);
    expect(visible("topic", "all", "ordering", "descending")).toEqual(["first", "second"]);
  });
});
