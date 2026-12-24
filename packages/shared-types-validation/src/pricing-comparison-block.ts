import { z } from "zod";
import { blockIconKeys } from "./block-icons.ts";
import {
  pricingComparisonCellSchema,
  pricingComparisonValuesV1Schema,
  pricingPlanKeySchema,
  pricingPlanSelectionSchema,
  type PricingComparisonCell
} from "./public-pricing.ts";

const identifier = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[\w-]+$/)
  .refine((value) => !["__proto__", "prototype", "constructor"].includes(value));
const text = z
  .string()
  .trim()
  .max(1000)
  .regex(/^[^<>]*$/);
const labels = { labelAr: text, labelEn: text };
const named = (value: { labelAr: string; labelEn: string }) =>
  Boolean(value.labelAr || value.labelEn);
const unique = (items: { id: string }[]) =>
  new Set(items.map((item) => item.id)).size === items.length;

const rowSchema = z
  .object({
    id: identifier,
    ...labels,
    hidden: z.boolean().optional(),
    featureId: identifier.optional(),
    iconKey: z.enum(blockIconKeys).optional(),
    iconMediaId: identifier.optional(),
    tooltipAr: text.optional(),
    tooltipEn: text.optional(),
    cells: z
      .record(identifier, pricingComparisonCellSchema)
      .refine((cells) => Object.keys(cells).length <= 100)
  })
  .strict()
  .refine(named, "Enter a feature name.");

const groupSchema = z
  .object({
    id: identifier,
    ...labels,
    moduleId: identifier.optional(),
    iconKey: z.enum(blockIconKeys).optional(),
    hidden: z.boolean().optional(),
    rows: z.array(rowSchema).max(500).refine(unique, "Duplicate feature row.")
  })
  .strict()
  .refine((group) => !!group.moduleId || named(group), "Choose a module or enter a heading.");

const columnSchema = z
  .object({
    labelAr: text.optional(),
    labelEn: text.optional(),
    ctaAr: text.optional(),
    ctaEn: text.optional(),
    externalLinkKey: pricingPlanKeySchema.optional(),
    showAction: z.boolean().optional()
  })
  .strict();

export const comparisonGroupsSchema = z
  .array(groupSchema)
  .max(500)
  .refine(unique, "Duplicate group.")
  .refine(
    (groups) => groups.reduce((count, group) => count + group.rows.length, 0) <= 500,
    "Too many comparison rows."
  );

export const pricingComparisonBlockSchema = z.object({
  selectedPlanIds: pricingPlanSelectionSchema.optional(),
  comparisonGroups: comparisonGroupsSchema.optional(),
  comparisonColumns: z
    .record(identifier, columnSchema)
    .refine((data) => Object.keys(data).length <= 100)
    .optional(),
  showComparisonActions: z.boolean().optional(),
  showComparisonIcons: z.boolean().optional(),
  defaultBillingPeriod: z.enum(["monthly", "yearly"]).optional()
});

// The editor sends unfinished items on every keystroke. Keep persisted
// validation strict, but exclude invalid siblings from the live preview.
export function previewComparisonSettings(config: Record<string, unknown>) {
  if (!Array.isArray(config.comparisonGroups))
    return pricingComparisonBlockSchema.safeParse(config);
  const comparisonGroups = config.comparisonGroups.flatMap((group) => {
    if (!group || typeof group !== "object" || !Array.isArray(group.rows)) return [];
    const rows = group.rows.filter((row: unknown) => rowSchema.safeParse(row).success);
    const complete = groupSchema.safeParse({ ...group, rows });
    return complete.success ? [complete.data] : [];
  });
  return pricingComparisonBlockSchema.safeParse({ ...config, comparisonGroups });
}

export type ComparisonGroup = z.infer<typeof groupSchema>;
export type ComparisonRow = z.infer<typeof rowSchema>;
export type ComparisonColumn = z.infer<typeof columnSchema>;

// Existing sections have no local rows. Copy the original order and bind legacy
// plan keys to immutable IDs so a newly created plan cannot inherit stale cells.
export function legacyComparisonGroups(
  rows: readonly {
    id: string;
    labelAr: string;
    labelEn: string;
    ordering: number;
    values: unknown;
  }[],
  plans: readonly { id: string; key: string }[]
): ComparisonGroup[] {
  const groups = new Map<string, ComparisonGroup & { ordering: number }>();
  for (const row of [...rows].sort((a, b) => a.ordering - b.ordering)) {
    const parsed = pricingComparisonValuesV1Schema.safeParse(row.values);
    if (!parsed.success) continue;
    const { group, tooltipAr, tooltipEn, cells } = parsed.data;
    const item = groups.get(group.key) ?? {
      id: group.key,
      labelAr: group.labelAr,
      labelEn: group.labelEn,
      ordering: group.ordering,
      rows: [] as ComparisonRow[]
    };
    const mapped: Record<string, PricingComparisonCell> = {};
    for (const plan of plans) {
      const cell = cells[plan.key];
      if (Object.hasOwn(cells, plan.key) && cell) mapped[plan.id] = cell;
    }
    item.rows.push({
      id: row.id,
      labelAr: row.labelAr,
      labelEn: row.labelEn,
      ...(tooltipAr ? { tooltipAr } : {}),
      ...(tooltipEn ? { tooltipEn } : {}),
      cells: mapped
    });
    groups.set(group.key, item);
  }
  return [...groups.values()]
    .sort((a, b) => a.ordering - b.ordering)
    .map(({ id, labelEn, labelAr, rows }) => ({ id, labelEn, labelAr, rows }));
}
