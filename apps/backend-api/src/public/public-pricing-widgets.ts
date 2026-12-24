import type { Prisma } from "@taskedin/database/client";
import {
  MAX_PUBLISHED_PRICING_PLANS,
  pricingComparisonBlockSchema,
  type ComparisonColumn,
  type ComparisonGroup
} from "@taskedin/shared-types-validation";
import type { PrismaService } from "../database/prisma.service.js";

type Widget = { id: string; widgetDefinition: { key: string }; config: Prisma.JsonValue };
type Settings = ReturnType<typeof pricingComparisonBlockSchema.parse>;
type Plan = { id: string; key: string };

function visibleGroups(groups: ComparisonGroup[]) {
  return groups.flatMap((group) => {
    if (group.hidden) return [];
    const rows = group.rows.filter((row) => !row.hidden);
    return rows.length ? [{ ...group, rows }] : [];
  });
}

function publicColumn(column: ComparisonColumn, showActions?: boolean) {
  if (showActions !== false && column.showAction !== false) return column;
  const { labelAr, labelEn } = column;
  return { labelAr, labelEn, showAction: false };
}

function projectSettings(
  settings: Settings,
  plans: Plan[],
  modules: ReadonlySet<string>
): Prisma.JsonObject {
  const { selectedPlanIds, comparisonGroups, comparisonColumns } = settings;
  const ids = new Set<string>();
  if (selectedPlanIds?.length) {
    for (const value of selectedPlanIds) {
      const plan =
        plans.find((item) => item.id === value) ?? plans.find((item) => item.key === value);
      if (plan) ids.add(plan.id);
    }
  } else {
    for (const plan of plans) ids.add(plan.id);
  }
  // Missing local groups means legacy rows, and an empty selection means all plans.
  // Suppress fallback when every referenced plan has disappeared.
  if (!ids.size) return { selectedPlanIds: [], comparisonGroups: [], comparisonColumns: {} };

  const groups = comparisonGroups
    ?.filter((group) => !group.moduleId || modules.has(group.moduleId))
    .map((group) => ({
      ...group,
      rows: group.rows.map((row) => ({
        ...row,
        cells: Object.fromEntries(Object.entries(row.cells).filter(([id]) => ids.has(id)))
      }))
    }));
  const columns =
    comparisonColumns &&
    Object.fromEntries(
      Object.entries(comparisonColumns)
        .filter(([id]) => ids.has(id))
        .map(([id, column]) => [id, publicColumn(column, settings.showComparisonActions)])
    );
  return {
    ...(selectedPlanIds?.length ? { selectedPlanIds: [...ids] } : {}),
    ...(groups ? { comparisonGroups: groups } : {}),
    ...(columns ? { comparisonColumns: columns } : {})
  };
}

/** Batch only the references needed by comparison blocks on this public page. */
export async function publicComparisonConfigs(
  prisma: Pick<PrismaService, "pricingPlan" | "pricingModule">,
  widgets: readonly Widget[]
) {
  const configs = new Map<string, Prisma.JsonObject>();
  const tables: { id: string; source: Prisma.JsonObject; settings: Settings }[] = [];
  const moduleIds = new Set<string>();
  for (const { id, widgetDefinition, config } of widgets) {
    if (
      widgetDefinition?.key !== "comparison_table" ||
      !config ||
      typeof config !== "object" ||
      Array.isArray(config)
    )
      continue;
    const parsed = pricingComparisonBlockSchema.safeParse(config);
    if (!parsed.success) {
      configs.set(id, {
        ...config,
        selectedPlanIds: [],
        comparisonGroups: [],
        comparisonColumns: {}
      });
      continue;
    }
    const settings = parsed.data;
    if (
      !settings.selectedPlanIds?.length &&
      !settings.comparisonGroups &&
      !settings.comparisonColumns
    )
      continue;
    if (settings.comparisonGroups) {
      settings.comparisonGroups = visibleGroups(settings.comparisonGroups);
      for (const group of settings.comparisonGroups) {
        if (group.moduleId) moduleIds.add(group.moduleId);
      }
    }
    tables.push({ id, source: config, settings });
  }
  if (!tables.length) return configs;
  const [plans, modules] = await Promise.all([
    prisma.pricingPlan.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, key: true },
      orderBy: [{ ordering: "asc" }, { id: "asc" }],
      take: MAX_PUBLISHED_PRICING_PLANS
    }),
    moduleIds.size
      ? prisma.pricingModule.findMany({
          where: { id: { in: [...moduleIds] } },
          select: { id: true }
        })
      : []
  ]);
  const available = new Set(modules.map(({ id }) => id));
  for (const { id, source, settings } of tables) {
    configs.set(id, { ...source, ...projectSettings(settings, plans, available) });
  }
  return configs;
}
