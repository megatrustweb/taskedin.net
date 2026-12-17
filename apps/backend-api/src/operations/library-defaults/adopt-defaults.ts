import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@taskedin/database/client";
import { CUSTOM_CODE_BLOCK_KEY } from "@taskedin/shared-types-validation";
import { launchChecklist } from "../../../../../packages/database/prisma/seed/cms/custom-code-example.ts";
import { SectionWriteValidationService } from "../../cms/shared/section-write-validation.service.js";
import { presentationPreset } from "../../cms/shared/section-config-validation.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { planSections, type DesiredSection, type BlockSeedSource } from "./section-plan.js";

type Tx = Prisma.TransactionClient;
export type LibrarySource = {
  template: string;
  slug: string | null;
  reviewedPolicyDraft?: boolean;
};
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("A section object is required.");
  return value as Record<string, unknown>;
}
function json(source: BlockSeedSource) {
  return {
    contentAr: source.contentAr,
    contentEn: source.contentEn,
    config: source.config ?? Prisma.DbNull
  };
}

async function authorize(tx: Tx, actorId: string) {
  const actor = await tx.staffUser.findFirstOrThrow({
    where: { id: actorId, status: "ACTIVE", role: { key: "super_admin" } },
    select: {
      role: { select: { permissions: { select: { permission: { select: { key: true } } } } } }
    }
  });
  const allowed = new Set(actor.role.permissions.map((x) => x.permission.key));
  if (
    !["pages.read", "templates.write", "blocks.write", "page_builder.write"].every((k) =>
      allowed.has(k)
    )
  )
    throw Error("Missing operator permissions.");
}

async function applyTemplate(
  tx: Tx,
  actorId: string,
  template: Prisma.TemplateGetPayload<{ include: { sections: true } }>,
  rows: ReturnType<typeof planSections>
) {
  const changed = rows.filter((row) => row.changed);
  if (!changed.length) return;
  const id = template.id;
  await tx.template.update({
    where: { id, version: template.version },
    data: { revision: { increment: 1 }, version: { increment: 1 }, updatedById: actorId }
  });
  // Park moved rows outside the destination range to preserve unique ordering and foreign keys.
  const offset = 1 + Math.max(rows.length, ...template.sections.map((s) => s.ordering));
  for (const { ordering, previous } of changed) {
    if (previous && previous.ordering !== ordering)
      await tx.templateSection.update({
        where: { id: previous.id, version: previous.version },
        data: { ordering: offset + ordering }
      });
  }
  for (const { ordering, previous, section } of changed) {
    const data = { ...json(section), ordering, status: section.status, updatedById: actorId };
    if (previous)
      await tx.templateSection.update({
        where: { id: previous.id, version: previous.version },
        data: { ...data, version: { increment: 1 } }
      });
    else
      await tx.templateSection.create({
        data: {
          ...data,
          blockDefinitionId: section.blockDefinitionId,
          templateId: id,
          createdById: actorId
        }
      });
  }
  await tx.auditLog.create({
    data: {
      action: "template.section_update",
      entityType: "Template",
      entityId: id,
      actorId,
      metadata: {
        expectedVersion: template.version,
        sectionCount: rows.length,
        changed: changed.length
      }
    }
  });
}

// Operator-only local maintenance. No route, deployment hook or automatic seeding.
// The first occurrence of a block supplies its library default. Templates retain every occurrence.
export async function adoptDefaults(
  db: PrismaService,
  actorId: string,
  sources: LibrarySource[],
  approval?: string
) {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.APP_ENV !== "local" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/taskedin_cms_dev"
  )
    throw Error("Requires local Taskedin development database.");
  if (!sources.length || new Set(sources.map((s) => s.template)).size !== sources.length)
    throw Error("Expected unique template sources.");
  const validator = new SectionWriteValidationService(db);
  return db.$transaction(
    async (tx) => {
      await authorize(tx, actorId);
      const blocks = await tx.blockDefinition.findMany({
        where: { status: "ACTIVE" },
        orderBy: { key: "asc" }
      });
      const defaults = new Map<string, BlockSeedSource>();
      const plans = [];
      for (const entry of sources) {
        const template = await tx.template.findFirstOrThrow({
          where: { key: entry.template, status: "ACTIVE" },
          include: { sections: { orderBy: { ordering: "asc" } } }
        });
        const embed = blocks.find((b) => b.key === CUSTOM_CODE_BLOCK_KEY);
        const desired: DesiredSection[] = [];
        if (!entry.slug) {
          if (
            !embed ||
            template.key !== "blank_page_template" ||
            template.sections.length !== 1 ||
            template.sections[0].blockDefinitionId !== embed.id
          )
            throw Error("Unexpected embed template.");
          desired.push({
            ...launchChecklist,
            sourceTemplateSectionId: null,
            status: "ACTIVE",
            blockDefinitionId: embed.id
          });
        } else {
          const pages = await tx.page.findMany({
            where: {
              sourceTemplateId: template.id,
              slugEn: entry.slug,
              purpose: template.purpose,
              status:
                entry.reviewedPolicyDraft && template.purpose === "POLICY" ? "DRAFT" : "PUBLISHED"
            },
            include: { widgets: { orderBy: { ordering: "asc" } } },
            take: 2
          });
          if (pages.length !== 1 || !pages[0].widgets.length)
            throw Error("Check page for " + entry.template);
          for (const w of pages[0].widgets) {
            if (w.blockDefinitionId === embed?.id)
              throw Error("Page-authored code cannot become a library default.");
            desired.push({
              blockDefinitionId: w.blockDefinitionId,
              status: w.status,
              sourceTemplateSectionId: w.sourceTemplateSectionId,
              contentAr: record(w.contentAr) as Prisma.InputJsonObject,
              contentEn: record(w.contentEn) as Prisma.InputJsonObject,
              config: w.config as Prisma.InputJsonValue | null
            });
          }
        }
        for (const w of desired) {
          const block = blocks.find((b) => b.id === w.blockDefinitionId);
          if (!block) throw Error("Inactive or missing block.");
          const valid = await validator.validate({
            rendererDefinitionId: block.widgetDefinitionId,
            contentAr: record(w.contentAr),
            contentEn: record(w.contentEn),
            config: w.config ? record(w.config) : null
          });
          if (
            block.key !== CUSTOM_CODE_BLOCK_KEY &&
            (presentationPreset(valid.config) ?? "default") !== block.styleKey
          )
            throw Error("Wrong block variant " + block.key);
          w.contentAr = valid.contentAr;
          w.contentEn = valid.contentEn;
          w.config =
            valid.config === undefined ||
            valid.config === Prisma.DbNull ||
            valid.config === Prisma.JsonNull
              ? null
              : (valid.config as Prisma.InputJsonValue);
          if (!defaults.has(block.id)) defaults.set(block.id, w);
        }
        const rows = planSections(template.sections, desired);
        plans.push({ template, rows });
      }
      const changes = blocks.flatMap((block) => {
        const source = defaults.get(block.id);
        if (
          !source ||
          isDeepStrictEqual(
            [block.defaultContentAr, block.defaultContentEn, block.defaultConfig],
            [source.contentAr, source.contentEn, source.config]
          )
        )
          return [];
        return [{ block, source }];
      });
      const digest = createHash("sha256")
        .update(JSON.stringify({ sources, blocks, plans }))
        .digest("hex");
      if (approval) {
        if (approval !== digest) throw Error("Review a fresh plan before writing.");
        for (const { template, rows } of plans) await applyTemplate(tx, actorId, template, rows);
        for (const { block, source } of changes) {
          const data = json(source);
          await tx.blockDefinition.update({
            where: { id: block.id, version: block.version },
            data: {
              defaultContentAr: data.contentAr,
              defaultContentEn: data.contentEn,
              defaultConfig: data.config,
              version: { increment: 1 },
              updatedById: actorId
            }
          });
          await tx.auditLog.create({
            data: {
              action: "block.defaults_update",
              entityType: "BlockDefinition",
              entityId: block.id,
              actorId,
              metadata: { expectedVersion: block.version }
            }
          });
        }
      }
      return {
        digest,
        applied: Boolean(approval),
        coveredBlocks: defaults.size,
        changedBlocks: changes.length,
        skipped: blocks.filter((b) => !defaults.has(b.id)).map((b) => b.key),
        templates: plans.map(({ template, rows }) => ({
          key: template.key,
          sections: rows.length,
          changed: rows.filter((r) => r.changed).length
        }))
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 }
  );
}
