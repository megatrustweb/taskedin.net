import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { compositionConflict } from "../shared/optimistic-update.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { CompositionSnapshotService } from "./composition-snapshot.service.js";
import { assertCustomCodeInstanceLimit } from "./custom-code-instance-limit.js";
import type { SectionHistoryDto } from "./dto/section-history.dto.js";
import { applySectionHistory } from "./section-history.js";
import type {
  AddTemplateSectionDto,
  ReorderSectionsDto,
  SectionVersionPreconditionsDto,
  SetSectionVisibilityDto,
  UpdateOwnedSectionDto
} from "./dto/composition.dto.js";
import {
  addTemplateSection,
  duplicateTemplateSection,
  removeTemplateSection,
  reorderTemplateSections,
  setTemplateSectionVisibility,
  updateTemplateSection
} from "./template-section-mutations.js";

interface MutationEnvelope<Payload extends object> {
  ownerVersion: number;
  ownerRevision: number;
  payload: Payload;
}

@Injectable()
export class TemplateCompositionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SectionWriteValidationService)
    private readonly validation: SectionWriteValidationService,
    @Inject(CompositionSnapshotService)
    private readonly snapshots: CompositionSnapshotService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async add(templateId: string, dto: AddTemplateSectionDto, actorId?: string) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      addTemplateSection(transaction, templateId, dto, actorId, this.snapshots)
    );
    await this.auditMutation(
      "template.section_add",
      templateId,
      result.payload.section.id,
      actorId
    );
    return flattenEnvelope(result);
  }

  async update(
    templateId: string,
    sectionId: string,
    dto: UpdateOwnedSectionDto,
    actorId?: string
  ) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      updateTemplateSection(transaction, templateId, sectionId, dto, actorId, this.validation)
    );
    const { auditMetadata, ...payload } = result.payload;
    await this.auditMutation(
      "template.section_update",
      templateId,
      sectionId,
      actorId,
      dto.expectedVersion,
      auditMetadata
    );
    return flattenEnvelope({ ...result, payload });
  }

  async duplicate(
    templateId: string,
    sectionId: string,
    dto: SectionVersionPreconditionsDto,
    actorId?: string
  ) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      duplicateTemplateSection(transaction, templateId, sectionId, dto, actorId, this.snapshots)
    );
    await this.auditMutation(
      "template.section_duplicate",
      templateId,
      result.payload.section.id,
      actorId,
      dto.expectedSectionVersion,
      { sourceSectionId: sectionId }
    );
    return flattenEnvelope(result);
  }

  history(templateId: string, dto: SectionHistoryDto, actorId?: string) {
    return applySectionHistory(
      { prisma: this.prisma, validation: this.validation, audit: this.audit },
      { ownerType: "template", ownerId: templateId },
      dto,
      actorId
    );
  }

  async reorder(templateId: string, dto: ReorderSectionsDto, actorId?: string) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      reorderTemplateSections(transaction, templateId, dto)
    );
    await this.auditMutation("template.sections_reorder", templateId, undefined, actorId);
    return flattenEnvelope(result);
  }

  async setVisibility(
    templateId: string,
    sectionId: string,
    dto: SetSectionVisibilityDto,
    actorId?: string
  ) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      setTemplateSectionVisibility(transaction, templateId, sectionId, dto, actorId)
    );
    await this.auditMutation(
      dto.visible ? "template.section_restore" : "template.section_hide",
      templateId,
      sectionId,
      actorId,
      dto.expectedSectionVersion
    );
    return flattenEnvelope(result);
  }

  async remove(
    templateId: string,
    sectionId: string,
    dto: SectionVersionPreconditionsDto,
    actorId?: string
  ) {
    const result = await this.mutate(templateId, dto.expectedOwnerVersion, actorId, (transaction) =>
      removeTemplateSection(transaction, templateId, sectionId, dto)
    );
    await this.auditMutation(
      "template.section_delete",
      templateId,
      sectionId,
      actorId,
      dto.expectedSectionVersion
    );
    return flattenEnvelope(result);
  }

  private async mutate<Payload extends object>(
    templateId: string,
    expectedOwnerVersion: number,
    actorId: string | undefined,
    mutation: (transaction: Prisma.TransactionClient) => Promise<Payload>
  ): Promise<MutationEnvelope<Payload>> {
    return this.prisma.$transaction(async (transaction) => {
      const owner = await transaction.template.findUnique({
        where: { id: templateId },
        select: { id: true, version: true, revision: true }
      });
      if (!owner) throw new NotFoundException("Template not found.");
      if (owner.version !== expectedOwnerVersion) {
        throw compositionConflict(templateId, expectedOwnerVersion);
      }
      const payload = await mutation(transaction);
      await assertCustomCodeInstanceLimit(transaction, {
        ownerType: "template",
        ownerId: templateId
      });
      const updated = await transaction.template.updateMany({
        where: { id: templateId, version: expectedOwnerVersion },
        data: {
          revision: { increment: 1 },
          version: { increment: 1 },
          updatedById: actorId
        }
      });
      if (updated.count !== 1) throw compositionConflict(templateId, expectedOwnerVersion);
      return {
        ownerVersion: owner.version + 1,
        ownerRevision: owner.revision + 1,
        payload
      };
    });
  }

  private auditMutation(
    action: string,
    templateId: string,
    sectionId: string | undefined,
    actorId: string | undefined,
    expectedSectionVersion?: number,
    metadata: Record<string, unknown> = {}
  ) {
    return this.audit.write({
      actorId,
      action,
      entityType: "Template",
      entityId: templateId,
      metadata: {
        ...metadata,
        ...(sectionId ? { sectionId } : {}),
        ...(expectedSectionVersion ? { expectedSectionVersion } : {})
      }
    });
  }
}

function flattenEnvelope<Payload extends object>(envelope: MutationEnvelope<Payload>) {
  return {
    ownerVersion: envelope.ownerVersion,
    ownerRevision: envelope.ownerRevision,
    ...envelope.payload
  };
}
