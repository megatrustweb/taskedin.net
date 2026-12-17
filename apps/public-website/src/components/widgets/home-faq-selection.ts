import type { JsonObject } from "../../lib/types";

export const maximumHomeFaqsPerColumn = 6;
export const defaultHomeFaqsPerColumn = 5;

export type HomeFaqColumns = Readonly<{
  columnOneIds: string[];
  columnTwoIds: string[];
}>;

function configuredIds(config: JsonObject, key: "faqColumnOneIds" | "faqColumnTwoIds") {
  const value = config[key];
  return Array.isArray(value) ? value : [];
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

export function resolveHomeFaqColumns(
  faqIds: readonly string[],
  config: JsonObject
): HomeFaqColumns {
  const availableIds = new Set(faqIds);
  const configuredFirstColumn = configuredIds(config, "faqColumnOneIds");
  const configuredSecondColumn = configuredIds(config, "faqColumnTwoIds");
  const hasConfiguredColumns =
    configuredFirstColumn.length > 0 || configuredSecondColumn.length > 0;
  const fallbackIds = hasConfiguredColumns ? [] : faqIds.slice(0, defaultHomeFaqsPerColumn * 2);
  const firstColumn = hasConfiguredColumns
    ? configuredFirstColumn
    : fallbackIds.slice(0, defaultHomeFaqsPerColumn);
  const secondColumn = hasConfiguredColumns
    ? configuredSecondColumn
    : fallbackIds.slice(defaultHomeFaqsPerColumn);
  const usedIds = new Set<string>();

  return {
    columnOneIds: normalizeColumn(firstColumn, availableIds, usedIds),
    columnTwoIds: normalizeColumn(secondColumn, availableIds, usedIds)
  };
}
