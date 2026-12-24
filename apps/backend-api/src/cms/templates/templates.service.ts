import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { Prisma, type WidgetStatus } from "@taskedin/database/client";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { blockIdentityUpdate } from "../shared/block-identity.js";
import { optimisticUpdate } from "../shared/optimistic-update.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import type {
  CreateTemplateDto,
  DuplicateTemplateDto,
  ListTemplatesQueryDto,
  SetTemplateStatusDto,
  UpdateTemplateDto
} from "./dto/templates.dto.js";
import { TemplateUsageService } from "./template-usage.service.js";

const templateDetailInclude = {
  sections: {
    orderBy: [{ ordering: "asc" }, { id: "asc" }],
    include: {
      blockDefinition: {
        select: {
          id: true,
          key: true,
          nameAr: true,
          nameEn: true,
          category: true,
          styleKey: true,
          status: true,
          widgetDefinitionId: true,
          widgetDefinition: { select: { key: true, schema: true } }
        }
      }
    }
  }
} satisfies Prisma.TemplateInclude;

@Injectable()
export class TemplatesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TemplateUsageService) private readonly usage: TemplateUsageService,
    @Inject(PreviewMediaService) private readonly previewMedia: PreviewMediaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list(query: ListTemplatesQueryDto) {
    const search = query.search || undefined;
    const where: Prisma.TemplateWhereInput = {
      purpose: query.purpose,
      status: query.status as WidgetStatus | undefined,
      isSystem: query.kind === "SYSTEM" ? true : query.kind === "CUSTOM" ? false : undefined,
      OR: search
        ? [
            { key: { contains: search, mode: "insensitive" } },
            { nameAr: { contains: search, mode: "insensitive" } },
            { nameEn: { contains: search, mode: "insensitive" } }
          ]
        : undefined
    };
    const totalItems = await this.prisma.template.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
    const page = Math.min(query.page, totalPages);
    const templates = await this.prisma.template.findMany({
      where,
      select: {
        id: true,
        key: true,
        nameAr: true,
        nameEn: true,
        descriptionAr: true,
        descriptionEn: true,
        purpose: true,
        isSystem: true,
        status: true,
        revision: true,
        version: true,
        updatedAt: true,
        _count: { select: { sections: true } }
      },
      orderBy: [{ isSystem: "desc" }, { nameEn: "asc" }, { id: "asc" }],
      skip: (page - 1) * query.pageSize,
      take: query.pageSize
    });
    const usageCounts = await this.usage.counts(templates.map((template) => template.id));

    return {
      items: templates.map((template) => ({
        ...template,
        sectionCount: template._count?.sections ?? 0,
        pageCount: usageCounts.get(template.id) ?? 0
      })),
      pagination: {
        page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages
      }
    };
  }

  async get(id: string) {
    const template = await this.prisma.template.findUnique({
      where: { id },
      include: templateDetailInclude
    });
    if (!template) throw new NotFoundException("Template not found.");

    const [dependencies, sectionMedia] = await Promise.all([
      this.usage.dependencies(id),
      Promise.all(template.sections.map((section) => this.previewMedia.forSection(section)))
    ]);
    return {
      ...template,
      sections: template.sections.map(({ blockDefinition, ...section }) => {
        const { widgetDefinition, widgetDefinitionId, ...block } = blockDefinition;
        return {
          ...section,
          blockDefinition: {
            ...block,
            ...blockIdentityUpdate(block),
            rendererDefinitionId: widgetDefinitionId,
            renderer: widgetDefinition
          }
        };
      }),
      pageCount: dependencies.pageCount,
      previewMedia: uniqueMedia(sectionMedia.flat())
    };
  }

  async keyAvailability(value: string, excludeId?: string) {
    const key = normalizeTemplateKey(value);
    const existing = await this.prisma.template.findFirst({
      where: { key, id: excludeId ? { not: excludeId } : undefined },
      select: { id: true }
    });
    return { available: !existing, key };
  }

  async dependencies(id: string) {
    await this.requireTemplate(id);
    return this.usage.dependencies(id);
  }

  async create(dto: CreateTemplateDto, actorId?: string) {
    const key = normalizeTemplateKey(dto.key);
    const result = await this.withUniqueKeyConflict(() =>
      this.prisma.template.create({
        data: {
          key,
          nameAr: dto.nameAr,
          nameEn: dto.nameEn,
          descriptionAr: dto.descriptionAr,
          descriptionEn: dto.descriptionEn,
          purpose: dto.purpose,
          isSystem: false,
          status: "DRAFT",
          createdById: actorId,
          updatedById: actorId
        }
      })
    );
    await this.audit.write({
      actorId,
      action: "template.create",
      entityType: "Template",
      entityId: result.id
    });
    return result;
  }

  async update(id: string, dto: UpdateTemplateDto, actorId?: string) {
    const current = await this.requireTemplate(id);
    if (dto.key && current.isSystem && normalizeTemplateKey(dto.key) !== current.key) {
      throw new ConflictException({
        code: "SYSTEM_TEMPLATE_KEY_IMMUTABLE",
        message: "System Template keys are code-owned and cannot be changed."
      });
    }
    if (dto.purpose && dto.purpose !== current.purpose) {
      const dependencies = await this.usage.dependencies(id);
      if (dependencies.pageCount > 0) {
        throw new ConflictException({
          code: "TEMPLATE_PURPOSE_IMMUTABLE",
          message: "A template purpose cannot change after pages depend on it.",
          pageCount: dependencies.pageCount
        });
      }
    }

    const result = await this.withUniqueKeyConflict(() =>
      optimisticUpdate({
        id,
        expectedVersion: dto.expectedVersion,
        data: {
          key: dto.key ? normalizeTemplateKey(dto.key) : undefined,
          nameAr: dto.nameAr,
          nameEn: dto.nameEn,
          descriptionAr: dto.descriptionAr,
          descriptionEn: dto.descriptionEn,
          purpose: dto.purpose,
          updatedById: actorId
        },
        updateMany: (args) => this.prisma.template.updateMany(args),
        reload: (templateId) => this.get(templateId)
      })
    );
    await this.audit.write({
      actorId,
      action: "template.update",
      entityType: "Template",
      entityId: id,
      metadata: { expectedVersion: dto.expectedVersion }
    });
    return result;
  }

  async duplicate(id: string, dto: DuplicateTemplateDto, actorId?: string) {
    const key = normalizeTemplateKey(dto.key);
    const result = await this.withUniqueKeyConflict(() =>
      this.prisma.$transaction(async (transaction) => {
        const source = await transaction.template.findUnique({
          where: { id },
          include: { sections: { orderBy: [{ ordering: "asc" }, { id: "asc" }] } }
        });
        if (!source) throw new NotFoundException("Template not found.");
        assertExpectedVersion(id, dto.expectedVersion, source.version);
        if (!source.purpose) {
          throw new BadRequestException("The source template must have a page purpose.");
        }

        const copy = await transaction.template.create({
          data: {
            key,
            nameAr: dto.nameAr,
            nameEn: dto.nameEn,
            descriptionAr: dto.descriptionAr,
            descriptionEn: dto.descriptionEn,
            purpose: source.purpose,
            isSystem: false,
            status: "DRAFT",
            createdById: actorId,
            updatedById: actorId
          }
        });
        if (source.sections.length > 0) {
          await transaction.templateSection.createMany({
            data: source.sections.map((section) => ({
              templateId: copy.id,
              blockDefinitionId: section.blockDefinitionId,
              contentAr: jsonInput(section.contentAr),
              contentEn: jsonInput(section.contentEn),
              config: nullableJsonInput(section.config),
              ordering: section.ordering,
              status: section.status,
              isRequired: section.isRequired,
              createdById: actorId,
              updatedById: actorId
            }))
          });
        }
        return copy;
      })
    );
    await this.audit.write({
      actorId,
      action: "template.duplicate",
      entityType: "Template",
      entityId: result.id,
      metadata: { sourceTemplateId: id, expectedVersion: dto.expectedVersion }
    });
    return result;
  }

  async setStatus(id: string, dto: SetTemplateStatusDto, actorId?: string) {
    await this.requireTemplate(id);
    const result = await optimisticUpdate({
      id,
      expectedVersion: dto.expectedVersion,
      data: { status: dto.status as WidgetStatus, updatedById: actorId },
      updateMany: (args) => this.prisma.template.updateMany(args),
      reload: (templateId) => this.get(templateId)
    });
    await this.audit.write({
      actorId,
      action: "template.status_update",
      entityType: "Template",
      entityId: id,
      metadata: { status: dto.status, expectedVersion: dto.expectedVersion }
    });
    return result;
  }

  private async requireTemplate(id: string) {
    const template = await this.prisma.template.findUnique({ where: { id } });
    if (!template) throw new NotFoundException("Template not found.");
    return template;
  }

  private async withUniqueKeyConflict<Result>(operation: () => Promise<Result>): Promise<Result> {
    try {
      return await operation();
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException({
          code: "TEMPLATE_KEY_EXISTS",
          message: "A template with this key already exists.",
          fields: { key: true }
        });
      }
      throw error;
    }
  }
}

export function normalizeTemplateKey(value: string): string {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!key) throw new BadRequestException("Template key must contain letters or numbers.");
  return key;
}

function assertExpectedVersion(id: string, expectedVersion: number, actualVersion: number): void {
  if (expectedVersion === actualVersion) return;
  throw new ConflictException({
    code: "COMPOSITION_CONFLICT",
    message: "This composition changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}

function jsonInput(value: Prisma.JsonValue): Prisma.InputJsonValue | Prisma.JsonNullValueInput {
  return value === null ? Prisma.JsonNull : (structuredClone(value) as Prisma.InputJsonValue);
}

function nullableJsonInput(
  value: Prisma.JsonValue
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  return value === null ? Prisma.DbNull : (structuredClone(value) as Prisma.InputJsonValue);
}

function uniqueMedia<Value extends { id: string }>(media: Value[]): Value[] {
  return [...new Map(media.map((item) => [item.id, item])).values()];
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
