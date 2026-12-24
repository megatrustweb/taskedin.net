import { BadRequestException, ConflictException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";

import type { AuditService } from "../../audit/audit.service.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { compositionConflict } from "../shared/optimistic-update.js";
import type { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import {
  assertCustomCodeInstanceLimit,
  type CustomCodeOwner
} from "./custom-code-instance-limit.js";
import {
  historySectionLimit,
  type SectionHistoryDto,
  type SectionSnapshot
} from "./dto/section-history.dto.js";
import { restoreHistorySections } from "./restore-history-sections.js";

type Transaction = Prisma.TransactionClient;
type SectionRow = { id: string; ordering: number; version: number };

interface HistoryServices {
  prisma: PrismaService;
  validation: SectionWriteValidationService;
  audit: AuditService;
}

export async function applySectionHistory(
  services: HistoryServices,
  owner: CustomCodeOwner,
  dto: SectionHistoryDto,
  actorId?: string
) {
  const { ownerId, ownerType } = owner;
  const { expectedOwnerVersion } = dto;
  try {
    return await services.prisma.$transaction(async (tx) => {
      const result = await advanceOwner(tx, owner, expectedOwnerVersion, actorId);
      const current = await lockedSections(tx, owner);
      const { retained, moved, snapshots } = planHistory(owner, current, dto);
      await removeSections(tx, owner, dto.removed);
      await moveSections(tx, owner, moved, current);
      const { created, codeChanges } = await restoreHistorySections(
        tx,
        owner,
        snapshots,
        services.validation,
        actorId
      );
      await assertCustomCodeInstanceLimit(tx, owner);
      const sections = [...retained, ...created].sort((a, b) => a.ordering - b.ordering);
      await services.audit.write(
        {
          actorId,
          action: `${ownerType}.sections_history`,
          entityType: ownerType === "page" ? "Page" : "Template",
          entityId: ownerId,
          metadata: {
            expectedOwnerVersion,
            restoredIds: created.map(({ id }) => id),
            removedIds: dto.removed.map(({ id }) => id),
            orderedIds: sections.map(({ id }) => id),
            ...(codeChanges.length ? { codeChanges } : {})
          }
        },
        tx
      );
      return { ...result, sections };
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (["P2002", "P2003", "P2025", "P2034"].includes(error.code) ||
        (error.code === "P2010" && error.meta?.code === "55P03"))
    ) {
      throw compositionConflict(ownerId, expectedOwnerVersion);
    }
    throw error;
  }
}

async function advanceOwner(
  tx: Transaction,
  owner: CustomCodeOwner,
  version: number,
  actorId?: string
) {
  const where = { id: owner.ownerId, version };
  const change = { version: { increment: 1 }, updatedById: actorId };
  if (owner.ownerType === "page") {
    const [page] = await tx.page.updateManyAndReturn({
      where,
      data: { ...change, compositionMode: "CUSTOM" },
      select: {
        id: true,
        purpose: true,
        compositionMode: true,
        version: true,
        sourceTemplateId: true,
        sourceTemplateRevision: true
      }
    });
    if (!page) throw compositionConflict(owner.ownerId, version);
    return { page };
  }
  const [template] = await tx.template.updateManyAndReturn({
    where,
    data: { ...change, revision: { increment: 1 } },
    select: { version: true, revision: true }
  });
  if (!template) throw compositionConflict(owner.ownerId, version);
  return { ownerVersion: template.version, ownerRevision: template.revision };
}

export function lockedSections(tx: Transaction, owner: CustomCodeOwner) {
  // Lock before checking relations in the next statement. This excludes new FK references
  // (QR scans or Page snapshots) racing with a history deletion. Other authoring paths
  // can lock sections before updating the owner, so avoid waiting on a competing writer.
  const scope =
    owner.ownerType === "page"
      ? Prisma.sql`"PageWidget" WHERE "pageId" = ${owner.ownerId}`
      : Prisma.sql`"TemplateSection" WHERE "templateId" = ${owner.ownerId}`;
  return tx.$queryRaw<SectionRow[]>`
    SELECT id, ordering, version FROM ${scope}
    ORDER BY id LIMIT ${historySectionLimit + 1} FOR UPDATE NOWAIT
  `;
}

function planHistory(owner: CustomCodeOwner, current: SectionRow[], dto: SectionHistoryDto) {
  const remaining = new Map(current.map((section) => [section.id, section]));
  const retained: SectionRow[] = [];
  const moved: SectionRow[] = [];
  const snapshots: (SectionSnapshot & { ordering: number })[] = [];
  const invalid = () => new BadRequestException("Specify each owned section exactly once.");
  if (current.length > historySectionLimit) throw invalid();
  for (const { id, expectedSectionVersion } of dto.removed) {
    const section = remaining.get(id);
    if (!section) throw invalid();
    if (section.version !== expectedSectionVersion)
      throw compositionConflict(id, expectedSectionVersion);
    remaining.delete(id);
  }
  for (const [ordering, entry] of dto.sections.entries()) {
    if ("id" in entry) {
      const section = remaining.get(entry.id);
      if (!section) throw invalid();
      remaining.delete(entry.id);
      const next = { ...section, ordering };
      retained.push(next);
      if (section.ordering !== ordering) moved.push(next);
    } else {
      if (owner.ownerType === "page" && entry.isRequired !== undefined) {
        throw new BadRequestException("Only Template sections have a required flag.");
      }
      snapshots.push({ ...entry, ordering });
    }
  }
  if (remaining.size) throw invalid();
  if (!moved.length && !snapshots.length && !dto.removed.length) {
    throw new BadRequestException("The section structure has not changed.");
  }
  return { retained, moved, snapshots };
}

export async function removeSections(
  tx: Transaction,
  owner: CustomCodeOwner,
  removed: SectionHistoryDto["removed"]
) {
  if (!removed.length) return;
  const OR = removed.map(({ id, expectedSectionVersion }) => ({
    id,
    version: expectedSectionVersion
  }));
  const deleted =
    owner.ownerType === "page"
      ? await tx.pageWidget.deleteMany({
          where: { pageId: owner.ownerId, OR, appDownloadQrMetric: null }
        })
      : await tx.templateSection.deleteMany({
          where: { templateId: owner.ownerId, OR, sourcePageWidgets: { none: {} } }
        });
  if (deleted.count !== removed.length) {
    throw new ConflictException({
      code: "SECTION_HISTORY_DEPENDENCY",
      message: "A section has dependent data. This history change cannot remove it."
    });
  }
}

export async function moveSections(
  tx: Transaction,
  owner: CustomCodeOwner,
  moved: SectionRow[],
  current: SectionRow[]
) {
  if (!moved.length) return;
  if (owner.ownerType === "template") {
    // The template/ordering pair is unique. Vacate only the changed slots before a swap.
    const offset = 1 + Math.max(historySectionLimit, ...current.map((item) => item.ordering));
    await tx.templateSection.updateMany({
      where: { templateId: owner.ownerId, id: { in: moved.map(({ id }) => id) } },
      data: { ordering: { increment: offset } }
    });
  }
  for (const { id, ordering } of moved) {
    if (owner.ownerType === "page") {
      await tx.pageWidget.update({
        where: { id, pageId: owner.ownerId },
        data: { ordering },
        select: { id: true }
      });
    } else {
      await tx.templateSection.update({
        where: { id, templateId: owner.ownerId },
        data: { ordering },
        select: { id: true }
      });
    }
  }
}
