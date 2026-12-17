import type { FAQItem } from "../../lib/types";

export const maximumHomeFaqsPerColumn = 6;
export const defaultHomeFaqsPerColumn = 5;

export type HomeFaqColumnKey = "columnOneIds" | "columnTwoIds";

export interface HomeFaqColumns {
  columnOneIds: string[];
  columnTwoIds: string[];
}

function normalizeColumn(
  values: readonly unknown[],
  availableIds: ReadonlySet<string>,
  usedIds: Set<string>
) {
  const normalized: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const id = value.trim();
    if (!availableIds.has(id) || usedIds.has(id)) continue;
    normalized.push(id);
    usedIds.add(id);
    if (normalized.length === maximumHomeFaqsPerColumn) break;
  }
  return normalized;
}

export function defaultHomeFaqColumns(faqs: readonly Pick<FAQItem, "id">[]): HomeFaqColumns {
  return {
    columnOneIds: faqs.slice(0, defaultHomeFaqsPerColumn).map(({ id }) => id),
    columnTwoIds: faqs
      .slice(defaultHomeFaqsPerColumn, defaultHomeFaqsPerColumn * 2)
      .map(({ id }) => id)
  };
}

export function normalizeHomeFaqColumns(
  columns: Readonly<{ columnOneIds: readonly unknown[]; columnTwoIds: readonly unknown[] }>,
  faqs: readonly Pick<FAQItem, "id">[]
): HomeFaqColumns {
  const availableIds = new Set(faqs.map(({ id }) => id));
  const usedIds = new Set<string>();
  return {
    columnOneIds: normalizeColumn(columns.columnOneIds, availableIds, usedIds),
    columnTwoIds: normalizeColumn(columns.columnTwoIds, availableIds, usedIds)
  };
}

export function addHomeFaq(
  columns: HomeFaqColumns,
  column: HomeFaqColumnKey,
  faqId: string
): HomeFaqColumns {
  if (
    columns.columnOneIds.includes(faqId) ||
    columns.columnTwoIds.includes(faqId) ||
    columns[column].length >= maximumHomeFaqsPerColumn
  ) {
    return { columnOneIds: [...columns.columnOneIds], columnTwoIds: [...columns.columnTwoIds] };
  }
  return { ...columns, [column]: [...columns[column], faqId] };
}

export function removeHomeFaq(
  columns: HomeFaqColumns,
  column: HomeFaqColumnKey,
  faqId: string
): HomeFaqColumns {
  return { ...columns, [column]: columns[column].filter((id) => id !== faqId) };
}

export function moveHomeFaq(
  columns: HomeFaqColumns,
  column: HomeFaqColumnKey,
  fromIndex: number,
  toIndex: number
): HomeFaqColumns {
  const current = columns[column];
  if (
    fromIndex < 0 ||
    fromIndex >= current.length ||
    toIndex < 0 ||
    toIndex >= current.length ||
    fromIndex === toIndex
  ) {
    return { columnOneIds: [...columns.columnOneIds], columnTwoIds: [...columns.columnTwoIds] };
  }
  const next = [...current];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return { ...columns, [column]: next };
}

export function transferHomeFaq(
  columns: HomeFaqColumns,
  fromColumn: HomeFaqColumnKey,
  faqId: string
): HomeFaqColumns {
  const targetColumn: HomeFaqColumnKey =
    fromColumn === "columnOneIds" ? "columnTwoIds" : "columnOneIds";
  if (
    !columns[fromColumn].includes(faqId) ||
    columns[targetColumn].length >= maximumHomeFaqsPerColumn
  )
    return { columnOneIds: [...columns.columnOneIds], columnTwoIds: [...columns.columnTwoIds] };
  return {
    ...columns,
    [fromColumn]: columns[fromColumn].filter((id) => id !== faqId),
    [targetColumn]: [...columns[targetColumn], faqId]
  };
}
