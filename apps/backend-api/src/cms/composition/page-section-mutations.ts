import { NotFoundException } from "@nestjs/common";
import { Prisma, type WidgetStatus } from "@taskedin/database/client";

import type { CompositionSnapshotService } from "./composition-snapshot.service.js";
import { configForBlockAddition } from "./feature-section-layout.js";
import {
  applyDensePageOrdering,
  requireDensePagePermutation
} from "./dense-page-section-ordering.js";
import { compositionConflict } from "../shared/optimistic-update.js";
import type { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import type {
  AddPageSectionDto,
  PageSectionVersionDto,
  ReorderPageSectionsDto,
  SetPageSectionVisibilityDto,
  UpdatePageSectionDto
} from "../pages/dto/pages.dto.js";

type Transaction = Prisma.TransactionClient;

export async function addPageSection(
  transaction: Transaction,
  pageId: string,
  dto: AddPageSectionDto,
  actorId: string | undefined,
  snapshots: CompositionSnapshotService
) {
  const [block, ordering] = await Promise.all([
    transaction.blockDefinition.findUnique({ where: { id: dto.blockDefinitionId } }),
    transaction.pageWidget.count({ where: { pageId } })
  ]);
  if (!block) throw new NotFoundException("Block not found.");
  const snapshot = snapshots.fromBlock(block);
  const config = await configForBlockAddition(
    transaction,
    { pageId },
    snapshot.config,
    dto.featureDetailLayout
  );
  const section = await transaction.pageWidget.create({
    data: {
      pageId,
      widgetDefinitionId: block.widgetDefinitionId,
      blockDefinitionId: block.id,
      sourceTemplateId: null,
      sourceTemplateSectionId: null,
      contentAr: snapshot.contentAr as Prisma.InputJsonObject,
      contentEn: snapshot.contentEn as Prisma.InputJsonObject,
      config: nullableJsonInput(config),
      ordering,
      status: "ACTIVE",
      createdById: actorId,
      updatedById: actorId
    }
  });
  return { section };
}

export async function updatePageSection(
  transaction: Transaction,
  pageId: string,
  sectionId: string,
  dto: UpdatePageSectionDto,
  actorId: string | undefined,
  validation: SectionWriteValidationService
) {
  const section = await requirePageSection(transaction, pageId, sectionId);
  const config = dto.config === undefined ? requireNullableObject(section.config) : dto.config;
  const normalized = await validation.validate({
    rendererDefinitionId: section.blockDefinition.widgetDefinitionId,
    contentAr: dto.contentAr,
    contentEn: dto.contentEn,
    config
  });
  const { auditMetadata, ...persisted } = normalized;
  const updated = await transaction.pageWidget.updateMany({
    where: { id: sectionId, pageId, version: dto.expectedVersion },
    data: {
      contentAr: persisted.contentAr,
      contentEn: persisted.contentEn,
      config: persisted.config,
      updatedById: actorId,
      version: { increment: 1 }
    }
  });
  if (updated.count !== 1) throw compositionConflict(sectionId, dto.expectedVersion);
  return {
    section: { ...section, ...persisted, version: dto.expectedVersion + 1 },
    auditMetadata
  };
}

export async function duplicatePageSection(
  transaction: Transaction,
  pageId: string,
  sectionId: string,
  dto: PageSectionVersionDto,
  actorId: string | undefined,
  snapshots: CompositionSnapshotService
) {
  const sections = await orderedPageSections(transaction, pageId);
  const source = requireOwnedPageSection(sections, pageId, sectionId);
  assertSectionVersion(sectionId, dto.expectedSectionVersion, source.version);
  if (!source.blockDefinitionId) throw new NotFoundException("Page section Block is missing.");
  const snapshot = snapshots.fromTemplateSection({
    blockDefinitionId: source.blockDefinitionId,
    contentAr: source.contentAr,
    contentEn: source.contentEn,
    config: source.config
  });
  const insertion = source.ordering + 1;
  await applyDensePageOrdering(
    transaction,
    pageId,
    sections.map((section) => ({
      id: section.id,
      ordering: section.ordering >= insertion ? section.ordering + 1 : section.ordering
    }))
  );
  const section = await transaction.pageWidget.create({
    data: {
      pageId,
      widgetDefinitionId: source.widgetDefinitionId,
      blockDefinitionId: source.blockDefinitionId,
      sourceTemplateId: source.sourceTemplateId,
      sourceTemplateSectionId: source.sourceTemplateSectionId,
      contentAr: snapshot.contentAr as Prisma.InputJsonObject,
      contentEn: snapshot.contentEn as Prisma.InputJsonObject,
      config: nullableJsonInput(snapshot.config),
      ordering: insertion,
      status: source.status,
      createdById: actorId,
      updatedById: actorId
    }
  });
  return { section };
}

export async function reorderPageSections(
  transaction: Transaction,
  pageId: string,
  dto: ReorderPageSectionsDto
) {
  const current = await orderedPageSections(transaction, pageId);
  requireDensePagePermutation(current, dto.sections);
  await applyDensePageOrdering(transaction, pageId, dto.sections);
  return { sections: [...dto.sections].sort((left, right) => left.ordering - right.ordering) };
}

export async function setPageSectionVisibility(
  transaction: Transaction,
  pageId: string,
  sectionId: string,
  dto: SetPageSectionVisibilityDto,
  actorId?: string
) {
  const status: WidgetStatus = dto.visible ? "ACTIVE" : "DRAFT";
  await requirePageSection(transaction, pageId, sectionId);
  const updated = await transaction.pageWidget.updateMany({
    where: { id: sectionId, pageId, version: dto.expectedSectionVersion },
    data: { status, updatedById: actorId, version: { increment: 1 } }
  });
  if (updated.count !== 1) throw compositionConflict(sectionId, dto.expectedSectionVersion);
  return { section: { id: sectionId, status, version: dto.expectedSectionVersion + 1 } };
}

export async function removePageSection(
  transaction: Transaction,
  pageId: string,
  sectionId: string,
  dto: PageSectionVersionDto
) {
  const sections = await orderedPageSections(transaction, pageId);
  const source = requireOwnedPageSection(sections, pageId, sectionId);
  assertSectionVersion(sectionId, dto.expectedSectionVersion, source.version);
  const deleted = await transaction.pageWidget.deleteMany({
    where: { id: sectionId, pageId, version: dto.expectedSectionVersion }
  });
  if (deleted.count !== 1) throw compositionConflict(sectionId, dto.expectedSectionVersion);
  await applyDensePageOrdering(
    transaction,
    pageId,
    sections
      .filter((section) => section.id !== sectionId)
      .map((section, ordering) => ({ id: section.id, ordering }))
  );
  return { removedSectionId: sectionId };
}

function requirePageSection(transaction: Transaction, pageId: string, sectionId: string) {
  return transaction.pageWidget
    .findUnique({
      where: { id: sectionId },
      include: { blockDefinition: { select: { widgetDefinitionId: true } } }
    })
    .then((section) => {
      if (!section || section.pageId !== pageId || !section.blockDefinition) {
        throw new NotFoundException("Page section not found.");
      }
      return { ...section, blockDefinition: section.blockDefinition };
    });
}

function orderedPageSections(transaction: Transaction, pageId: string) {
  return transaction.pageWidget.findMany({
    where: { pageId },
    orderBy: [{ ordering: "asc" }, { id: "asc" }]
  });
}

function requireOwnedPageSection<Section extends { id: string; pageId: string }>(
  sections: readonly Section[],
  pageId: string,
  sectionId: string
): Section {
  const section = sections.find((candidate) => candidate.id === sectionId);
  if (!section || section.pageId !== pageId) throw new NotFoundException("Page section not found.");
  return section;
}

function assertSectionVersion(id: string, expectedVersion: number, actualVersion: number): void {
  if (expectedVersion !== actualVersion) throw compositionConflict(id, expectedVersion);
}

function requireNullableObject(value: Prisma.JsonValue): Record<string, unknown> | null {
  if (value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new NotFoundException("Stored page-section settings are invalid.");
  }
  return value as Record<string, unknown>;
}

export function nullableJsonInput(
  value: Record<string, unknown> | null
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  return value === null ? Prisma.DbNull : (value as Prisma.InputJsonObject);
}
