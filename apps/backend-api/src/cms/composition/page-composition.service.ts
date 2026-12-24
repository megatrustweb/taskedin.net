import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PageCompositionMode, Prisma } from "@taskedin/database/client";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import type {
  AddPageSectionDto,
  ApplyPageTemplateDto,
  PageSectionVersionDto,
  ReorderPageSectionsDto,
  SetPageSectionVisibilityDto,
  UpdatePageSectionDto
} from "../pages/dto/pages.dto.js";
import { compositionConflict } from "../shared/optimistic-update.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { CompositionSnapshotService } from "./composition-snapshot.service.js";
import { assertCustomCodeInstanceLimit } from "./custom-code-instance-limit.js";
import type { SectionHistoryDto } from "./dto/section-history.dto.js";
import { applySectionHistory } from "./section-history.js";
import {
  addPageSection,
  duplicatePageSection,
  nullableJsonInput,
  removePageSection,
  reorderPageSections,
  setPageSectionVisibility,
  updatePageSection
} from "./page-section-mutations.js";

type Transaction = Prisma.TransactionClient;

interface MutationEffect<Payload extends object> {
  payload: Payload;
  pageData?: Prisma.PageUncheckedUpdateManyInput;
  mode?: PageCompositionMode;
  auditMetadata?: Record<string, unknown>;
}

@Injectable()
export class PageCompositionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SectionWriteValidationService)
    private readonly validation: SectionWriteValidationService,
    @Inject(CompositionSnapshotService)
    private readonly snapshots: CompositionSnapshotService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async add(pageId: string, dto: AddPageSectionDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.section_add",
      async (transaction) => ({
        payload: await addPageSection(transaction, pageId, dto, actorId, this.snapshots),
        mode: "CUSTOM"
      })
    );
  }

  async update(pageId: string, sectionId: string, dto: UpdatePageSectionDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.section_update",
      async (transaction) => {
        const update = await updatePageSection(
          transaction,
          pageId,
          sectionId,
          dto,
          actorId,
          this.validation
        );
        return {
          payload: { section: update.section },
          auditMetadata: update.auditMetadata
        };
      },
      sectionId
    );
  }

  async duplicate(pageId: string, sectionId: string, dto: PageSectionVersionDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.section_duplicate",
      async (transaction) => ({
        payload: await duplicatePageSection(
          transaction,
          pageId,
          sectionId,
          dto,
          actorId,
          this.snapshots
        ),
        mode: "CUSTOM"
      }),
      sectionId
    );
  }

  history(pageId: string, dto: SectionHistoryDto, actorId?: string) {
    return applySectionHistory(
      { prisma: this.prisma, validation: this.validation, audit: this.audit },
      { ownerType: "page", ownerId: pageId },
      dto,
      actorId
    );
  }

  async reorder(pageId: string, dto: ReorderPageSectionsDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.sections_reorder",
      async (transaction) => ({
        payload: await reorderPageSections(transaction, pageId, dto),
        mode: "CUSTOM"
      })
    );
  }

  async setVisibility(
    pageId: string,
    sectionId: string,
    dto: SetPageSectionVisibilityDto,
    actorId?: string
  ) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      dto.visible ? "page.section_restore" : "page.section_hide",
      async (transaction) => ({
        payload: await setPageSectionVisibility(transaction, pageId, sectionId, dto, actorId),
        mode: "CUSTOM"
      }),
      sectionId
    );
  }

  async remove(pageId: string, sectionId: string, dto: PageSectionVersionDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.section_delete",
      async (transaction) => ({
        payload: await removePageSection(transaction, pageId, sectionId, dto),
        mode: "CUSTOM"
      }),
      sectionId
    );
  }

  async applyTemplate(pageId: string, dto: ApplyPageTemplateDto, actorId?: string) {
    return this.run(
      pageId,
      dto.expectedOwnerVersion,
      actorId,
      "page.template_apply",
      async (transaction) => {
        const template = await transaction.template.findUnique({
          where: { id: dto.templateId },
          include: {
            sections: {
              orderBy: [{ ordering: "asc" }, { id: "asc" }],
              include: { blockDefinition: { select: { widgetDefinitionId: true } } }
            }
          }
        });
        if (!template || template.status !== "ACTIVE") {
          throw new BadRequestException("Select an active page template.");
        }
        if (dto.mode === "REPLACE") {
          await transaction.pageWidget.deleteMany({ where: { pageId } });
        }
        const start =
          dto.mode === "APPEND" ? await transaction.pageWidget.count({ where: { pageId } }) : 0;
        const sections = template.sections.map((section, index) => {
          const snapshot = this.snapshots.fromTemplateSection(section);
          return {
            pageId,
            widgetDefinitionId: section.blockDefinition.widgetDefinitionId,
            blockDefinitionId: section.blockDefinitionId,
            sourceTemplateId: template.id,
            sourceTemplateSectionId: section.id,
            contentAr: snapshot.contentAr as Prisma.InputJsonObject,
            contentEn: snapshot.contentEn as Prisma.InputJsonObject,
            config: nullableJsonInput(snapshot.config),
            ordering: start + index,
            status: section.status,
            createdById: actorId,
            updatedById: actorId
          };
        });
        if (sections.length > 0) {
          await transaction.pageWidget.createMany({ data: sections });
        }
        const replacing = dto.mode === "REPLACE";
        return {
          payload: { appliedTemplateId: template.id, addedSectionCount: sections.length },
          mode: replacing ? "TEMPLATE" : "CUSTOM",
          pageData: replacing
            ? {
                sourceTemplateId: template.id,
                sourceTemplateRevision: template.revision
              }
            : undefined
        };
      },
      undefined,
      { templateId: dto.templateId, mode: dto.mode }
    );
  }

  private async run<Payload extends object>(
    pageId: string,
    expectedVersion: number,
    actorId: string | undefined,
    action: string,
    mutation: (transaction: Transaction, page: PageOwner) => Promise<MutationEffect<Payload>>,
    sectionId?: string,
    metadata: Record<string, unknown> = {}
  ) {
    const result = await this.prisma.$transaction(async (transaction) => {
      const page = await requirePage(transaction, pageId, expectedVersion);
      const effect = await mutation(transaction, page);
      await assertCustomCodeInstanceLimit(transaction, { ownerType: "page", ownerId: pageId });
      const compositionMode = effect.mode ?? page.compositionMode;
      const pageData = {
        ...effect.pageData,
        ...(effect.mode ? { compositionMode } : {}),
        updatedById: actorId,
        version: { increment: 1 as const }
      };
      const updated = await transaction.page.updateMany({
        where: { id: pageId, version: expectedVersion },
        data: pageData
      });
      if (updated.count !== 1) throw compositionConflict(pageId, expectedVersion);
      return {
        response: {
          page: { ...page, ...effect.pageData, compositionMode, version: page.version + 1 },
          ...effect.payload
        },
        auditMetadata: effect.auditMetadata
      };
    });
    await this.audit.write({
      actorId,
      action,
      entityType: "Page",
      entityId: pageId,
      metadata: {
        ...metadata,
        ...(sectionId ? { sectionId } : {}),
        expectedVersion,
        ...result.auditMetadata
      }
    });
    return result.response;
  }
}

interface PageOwner {
  id: string;
  purpose: Prisma.PageGetPayload<object>["purpose"];
  compositionMode: PageCompositionMode;
  version: number;
  sourceTemplateId: string;
  sourceTemplateRevision: number | null;
}

async function requirePage(
  transaction: Transaction,
  pageId: string,
  expectedVersion: number
): Promise<PageOwner> {
  const page = await transaction.page.findUnique({
    where: { id: pageId },
    select: {
      id: true,
      purpose: true,
      compositionMode: true,
      version: true,
      sourceTemplateId: true,
      sourceTemplateRevision: true
    }
  });
  if (!page) throw new NotFoundException("Page not found.");
  if (page.version !== expectedVersion) throw compositionConflict(pageId, expectedVersion);
  return page;
}
