import { ConflictException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Prisma } from "@taskedin/database/client";
import { hiddenPurposes } from "../../cms/pages/page-domain.guard.js";

const names = { id: true, nameAr: true, nameEn: true } as const;
const orderBy = { id: "asc" } as const;
const owners = {
  page: { permission: "pages.read", ar: "صفحة", en: "Page" },
  template: { permission: "templates.read", ar: "قالب", en: "Template" },
  block: { permission: "blocks.read", ar: "قسم", en: "Block" }
} as const;

export async function moduleUsage(
  tx: Prisma.TransactionClient,
  id: string,
  permissions: readonly string[] = []
) {
  // Include hidden sections and unpublished snapshots. These may be restored later.
  const config = { path: ["comparisonGroups"], array_contains: [{ moduleId: id }] };
  const [plans, pages, templates, defaults] = await Promise.all([
    tx.pricingPlan.findMany({
      where: { modules: { some: { pricingModuleId: id } } },
      select: names,
      orderBy: [{ ordering: "asc" }, orderBy]
    }),
    tx.pageWidget.findMany({
      where: { config },
      select: {
        id: true,
        page: { select: { id: true, purpose: true, titleAr: true, titleEn: true } }
      },
      orderBy
    }),
    tx.templateSection.findMany({
      where: { config },
      select: { id: true, template: { select: names } },
      orderBy
    }),
    tx.blockDefinition.findMany({ where: { defaultConfig: config }, select: names, orderBy })
  ]);
  const usageVersion = createHash("sha256")
    .update(JSON.stringify([id, plans, pages, templates, defaults]))
    .digest("hex");
  const references = [
    ...pages.map(({ page }) => ({
      kind: "page" as const,
      id: page.id,
      nameAr: page.titleAr,
      nameEn: page.titleEn
    })),
    ...templates.map(({ template }) => ({ kind: "template" as const, ...template })),
    ...defaults.map((block) => ({ kind: "block" as const, ...block }))
  ];
  // A pricing manager may have no access to draft page titles or template names.
  const restrictedPurposes = hiddenPurposes(permissions);
  const privatePages = new Set(
    pages.filter(({ page }) => restrictedPurposes.includes(page.purpose)).map(({ page }) => page.id)
  );
  const unique = new Map(references.map((item) => [item.kind + ":" + item.id, item]));
  const blocks = [...unique.values()].map((item, index) => {
    const owner = owners[item.kind];
    const restricted = item.kind === "page" && privatePages.has(item.id);
    return !restricted && permissions.includes(owner.permission)
      ? item
      : { kind: item.kind, id: `restricted-${index}`, nameAr: owner.ar, nameEn: owner.en };
  });
  return { plans, blocks, usageVersion };
}

export async function guardModuleRemoval(
  tx: Prisma.TransactionClient,
  id: string,
  usageVersion?: string,
  permissions?: readonly string[]
) {
  // Coordinate with the FK key-share lock held by new plan memberships.
  await tx.$queryRaw`SELECT id FROM "PricingModule" WHERE id = ${id} FOR UPDATE`;
  const current = await moduleUsage(tx, id, permissions);
  if (
    (current.plans.length || current.blocks.length || usageVersion) &&
    usageVersion !== current.usageVersion
  ) {
    throw new ConflictException({
      code: "PRICING_MODULE_IN_USE",
      message: "Review current pricing module usage before deleting.",
      ...current
    });
  }
  return current.plans;
}
