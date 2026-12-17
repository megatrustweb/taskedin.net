import { NotFoundException } from "@nestjs/common";
import { Prisma, type WidgetStatus } from "@taskedin/database/client";

import { compositionConflict } from "../shared/optimistic-update.js";
import type { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import type { CompositionSnapshotService } from "./composition-snapshot.service.js";
import { configForBlockAddition } from "./feature-section-layout.js";
import { applyDenseOrdering, requireDensePermutation } from "./dense-section-ordering.js";
import type {
  AddTemplateSectionDto,
  ReorderSectionsDto,
  SectionVersionPreconditionsDto,
  SetSectionVisibilityDto,
  UpdateOwnedSectionDto
} from "./dto/composition.dto.js";

type Transaction = Prisma.TransactionClient;

export async function addTemplateSection(
  transaction: Transaction,
  templateId: string,
  dto: AddTemplateSectionDto,
  actorId: string | undefined,
  snapshots: CompositionSnapshotService
) {
  const [block, ordering] = await Promise.all([
    transaction.blockDefinition.findUnique({ where: { id: dto.blockDefinitionId } }),
    transaction.templateSection.count({ where: { templateId } })
  ]);
  if (!block) throw new NotFoundException("Block not found.");
  const snapshot = snapshots.fromBlock(block);
  const config = await configForBlockAddition(
    transaction,
    { templateId },
    snapshot.config,
    dto.featureDetailLayout
  );
  const section = await transaction.templateSection.create({
    data: {
      templateId,
      blockDefinitionId: snapshot.blockDefinitionId,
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

export async function updateTemplateSection(
  transaction: Transaction,
  templateId: string,
  sectionId: string,
  dto: UpdateOwnedSectionDto,
  actorId: string | undefined,
  validation: SectionWriteValidationService
) {
  const section = await requireSection(transaction, templateId, sectionId);
  const config = dto.config === undefined ? requireNullableObject(section.config) : dto.config;
  const normalized = await validation.validate({
    rendererDefinitionId: section.blockDefinition.widgetDefinitionId,
    contentAr: dto.contentAr,
    contentEn: dto.contentEn,
    config
  });
  const updated = await transaction.templateSection.updateMany({
    where: { id: sectionId, templateId, version: dto.expectedVersion },
    data: {
      contentAr: normalized.contentAr,
      contentEn: normalized.contentEn,
      config: normalized.config,
      updatedById: actorId,
      version: { increment: 1 }
    }
  });
  if (updated.count !== 1) throw compositionConflict(sectionId, dto.expectedVersion);
  return {
    section: {
      ...section,
      contentAr: normalized.contentAr,
      contentEn: normalized.contentEn,
      config: normalized.config,
      version: dto.expectedVersion + 1
    },
    auditMetadata: normalized.auditMetadata
  };
}

export async function duplicateTemplateSection(
  transaction: Transaction,
  templateId: string,
  sectionId: string,
  dto: SectionVersionPreconditionsDto,
  actorId: string | undefined,
  snapshots: CompositionSnapshotService
) {
  const sections = await orderedSections(transaction, templateId);
  const source = requireOwnedSection(sections, templateId, sectionId);
  assertSectionVersion(source.id, dto.expectedSectionVersion, source.version);
  const snapshot = snapshots.fromTemplateSection(source);
  const insertion = source.ordering + 1;
  const existingOrder = sections.map((section) => ({
    id: section.id,
    ordering: section.ordering >= insertion ? section.ordering + 1 : section.ordering
  }));
  await applyDenseOrdering(transaction, templateId, existingOrder);
  const section = await transaction.templateSection.create({
    data: {
      templateId,
      blockDefinitionId: snapshot.blockDefinitionId,
      contentAr: snapshot.contentAr as Prisma.InputJsonObject,
      contentEn: snapshot.contentEn as Prisma.InputJsonObject,
      config: nullableJsonInput(snapshot.config),
      ordering: insertion,
      status: source.status,
      isRequired: false,
      createdById: actorId,
      updatedById: actorId
    }
  });
  return { section };
}

export async function reorderTemplateSections(
  transaction: Transaction,
  templateId: string,
  dto: ReorderSectionsDto
) {
  const sections = await orderedSections(transaction, templateId);
  requireDensePermutation(sections, dto.sections);
  await applyDenseOrdering(transaction, templateId, dto.sections);
  return { sections: [...dto.sections].sort((left, right) => left.ordering - right.ordering) };
}

export async function setTemplateSectionVisibility(
  transaction: Transaction,
  templateId: string,
  sectionId: string,
  dto: SetSectionVisibilityDto,
  actorId?: string
) {
  const status: WidgetStatus = dto.visible ? "ACTIVE" : "ARCHIVED";
  await requireSection(transaction, templateId, sectionId);
  const updated = await transaction.templateSection.updateMany({
    where: { id: sectionId, templateId, version: dto.expectedSectionVersion },
    data: { status, updatedById: actorId, version: { increment: 1 } }
  });
  if (updated.count !== 1) throw compositionConflict(sectionId, dto.expectedSectionVersion);
  return { section: { id: sectionId, status, version: dto.expectedSectionVersion + 1 } };
}

export async function removeTemplateSection(
  transaction: Transaction,
  templateId: string,
  sectionId: string,
  dto: SectionVersionPreconditionsDto
) {
  const sections = await orderedSections(transaction, templateId);
  const source = requireOwnedSection(sections, templateId, sectionId);
  assertSectionVersion(sectionId, dto.expectedSectionVersion, source.version);
  const deleted = await transaction.templateSection.deleteMany({
    where: { id: sectionId, templateId, version: dto.expectedSectionVersion }
  });
  if (deleted.count !== 1) throw compositionConflict(sectionId, dto.expectedSectionVersion);
  const remaining = sections
    .filter((section) => section.id !== sectionId)
    .map((section, ordering) => ({ id: section.id, ordering }));
  await applyDenseOrdering(transaction, templateId, remaining);
  return { removedSectionId: sectionId };
}

async function requireSection(transaction: Transaction, templateId: string, sectionId: string) {
  const section = await transaction.templateSection.findUnique({
    where: { id: sectionId },
    include: { blockDefinition: { select: { widgetDefinitionId: true } } }
  });
  if (!section || section.templateId !== templateId) {
    throw new NotFoundException("Template section not found.");
  }
  return section;
}

function orderedSections(transaction: Transaction, templateId: string) {
  return transaction.templateSection.findMany({
    where: { templateId },
    orderBy: [{ ordering: "asc" }, { id: "asc" }]
  });
}

function requireOwnedSection<Section extends { id: string; templateId: string }>(
  sections: readonly Section[],
  templateId: string,
  sectionId: string
): Section {
  const section = sections.find((candidate) => candidate.id === sectionId);
  if (!section || section.templateId !== templateId) {
    throw new NotFoundException("Template section not found.");
  }
  return section;
}

function assertSectionVersion(id: string, expectedVersion: number, actualVersion: number): void {
  if (expectedVersion !== actualVersion) throw compositionConflict(id, expectedVersion);
}

function requireNullableObject(value: Prisma.JsonValue): Record<string, unknown> | null {
  if (value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new NotFoundException("Stored section settings are invalid.");
  }
  return value as Record<string, unknown>;
}

function nullableJsonInput(
  value: Record<string, unknown> | null
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  return value === null ? Prisma.DbNull : (value as Prisma.InputJsonObject);
}
