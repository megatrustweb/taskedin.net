import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { blockIdentityUpdate } from "../shared/block-identity.js";
import { optimisticUpdate } from "../shared/optimistic-update.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { presentationPreset } from "../shared/section-config-validation.js";
import { safeSectionValidationException } from "../shared/section-validation-error.js";
import { setBlockStatus } from "./block-status.js";
import { blockFilter, blockPagination } from "./block-query.js";
import {
  blockPageUsage,
  blockTemplateUsage,
  usageByBlock,
  type BlockUsage
} from "./block-usage.js";
import type {
  BlockUsageQueryDto,
  ListBlocksQueryDto,
  SetBlockStatusDto,
  UpdateBlockDefaultsDto
} from "./dto/blocks.dto.js";

const rendererSelection = {
  key: true,
  schema: true
} as const;

const summaryBlockSelection = {
  id: true,
  key: true,
  nameAr: true,
  nameEn: true,
  descriptionAr: true,
  descriptionEn: true,
  category: true,
  styleKey: true,
  status: true,
  version: true,
  updatedAt: true,
  widgetDefinitionId: true,
  widgetDefinition: { select: { key: true } }
} as const satisfies Prisma.BlockDefinitionSelect;

const previewBlockSelection = {
  ...summaryBlockSelection,
  defaultContentAr: true,
  defaultContentEn: true,
  defaultConfig: true,
  catalogRevision: true,
  schemaVersion: true,
  widgetDefinition: { select: rendererSelection }
} as const satisfies Prisma.BlockDefinitionSelect;

type SummaryListBlock = Prisma.BlockDefinitionGetPayload<{ select: typeof summaryBlockSelection }>;
type PreviewListBlock = Prisma.BlockDefinitionGetPayload<{ select: typeof previewBlockSelection }>;
type SummaryListItem = ReturnType<typeof summaryItem>;
type PreviewProjection = {
  defaultContentAr: Prisma.JsonValue;
  defaultContentEn: Prisma.JsonValue;
  defaultConfig: Prisma.JsonValue;
  catalogRevision: number;
  schemaVersion: number;
  renderer: { id: string; key: string; schema: Prisma.JsonValue };
  previewMedia: Awaited<ReturnType<PreviewMediaService["forSection"]>>;
};

@Injectable()
export class BlocksService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SectionWriteValidationService)
    private readonly validation: SectionWriteValidationService,
    @Inject(PreviewMediaService) private readonly previewMedia: PreviewMediaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list(query: ListBlocksQueryDto, permissions: readonly string[]) {
    const where = blockFilter(query, permissions);
    const [totalItems, categories] = await Promise.all([
      this.prisma.blockDefinition.count({ where }),
      this.prisma.blockDefinition.groupBy({ by: ["category"], orderBy: { category: "asc" } })
    ]);
    const pagination = blockPagination(query.page, query.pageSize, totalItems);
    const listArgs: Pick<
      Prisma.BlockDefinitionFindManyArgs,
      "where" | "orderBy" | "skip" | "take"
    > = {
      where,
      orderBy: [{ category: "asc" }, { nameEn: "asc" }, { id: "asc" }],
      skip: (pagination.page - 1) * query.pageSize,
      take: query.pageSize
    };
    let items: Array<SummaryListItem & { preview?: PreviewProjection }>;
    if (query.includePreview) {
      const blocks = await this.prisma.blockDefinition.findMany({
        ...listArgs,
        select: previewBlockSelection
      });
      const usage = await usageByBlock(
        this.prisma,
        blocks.map((block) => block.id),
        permissions
      );
      items = await this.previewItems(blocks, usage);
    } else {
      const blocks = await this.prisma.blockDefinition.findMany({
        ...listArgs,
        select: summaryBlockSelection
      });
      const usage = await usageByBlock(
        this.prisma,
        blocks.map((block) => block.id),
        permissions
      );
      items = blocks.map((block) => summaryItem(block, usage));
    }

    return {
      items,
      categories: categories.map(({ category }) => category),
      pagination
    };
  }

  private async previewItems(blocks: PreviewListBlock[], usage: Map<string, BlockUsage>) {
    const mediaByBlock = await this.previewMedia.forSections(
      blocks.map((block) => ({
        key: block.id,
        contentAr: block.defaultContentAr,
        contentEn: block.defaultContentEn,
        config: block.defaultConfig
      }))
    );
    return blocks.map((block) => {
      const summary = summaryItem(block, usage);
      return {
        ...summary,
        preview: {
          defaultContentAr: block.defaultContentAr,
          defaultContentEn: block.defaultContentEn,
          defaultConfig: block.defaultConfig,
          catalogRevision: block.catalogRevision,
          schemaVersion: block.schemaVersion,
          renderer: {
            id: block.widgetDefinitionId,
            key: block.widgetDefinition.key,
            schema: block.widgetDefinition.schema
          },
          previewMedia: mediaByBlock.get(block.id) ?? []
        }
      };
    });
  }

  async get(id: string, permissions: readonly string[]) {
    const block = await this.prisma.blockDefinition.findUnique({
      where: { id },
      include: { widgetDefinition: { select: rendererSelection } }
    });
    if (!block) throw new NotFoundException("Block not found.");

    const [usage, previewMedia] = await Promise.all([
      usageByBlock(this.prisma, [id], permissions),
      this.previewMedia.forSection({
        contentAr: block.defaultContentAr,
        contentEn: block.defaultContentEn,
        config: block.defaultConfig
      })
    ]);
    const { widgetDefinition, ...definition } = block;

    return {
      ...definition,
      ...blockIdentityUpdate(definition),
      renderer: {
        id: block.widgetDefinitionId,
        key: widgetDefinition.key,
        schema: widgetDefinition.schema
      },
      usage: usage.get(id) ?? emptyUsage(),
      previewMedia
    };
  }

  pageUsage(id: string, query: BlockUsageQueryDto, permissions: readonly string[]) {
    return blockPageUsage(this.prisma, id, query, permissions);
  }

  templateUsage(id: string, query: BlockUsageQueryDto) {
    return blockTemplateUsage(this.prisma, id, query);
  }

  setStatus(id: string, dto: SetBlockStatusDto, actorId: string) {
    return setBlockStatus(this.prisma, this.audit, id, dto, actorId);
  }

  async updateDefaults(
    id: string,
    dto: UpdateBlockDefaultsDto,
    actorId: string,
    permissions: readonly string[] = []
  ) {
    const block = await this.prisma.blockDefinition.findUnique({
      where: { id },
      select: {
        widgetDefinitionId: true,
        defaultConfig: true,
        styleKey: true,
        widgetDefinition: { select: { key: true } }
      }
    });
    if (!block) throw new NotFoundException("Block not found.");

    const config = dto.config === undefined ? jsonObjectOrNull(block.defaultConfig) : dto.config;
    const normalized = await this.validation.validate({
      rendererDefinitionId: block.widgetDefinitionId,
      contentAr: dto.contentAr,
      contentEn: dto.contentEn,
      config
    });
    // A valid sibling preset still belongs to a different library identity.
    if (
      block.widgetDefinition.key !== CUSTOM_CODE_RENDERER_KEY &&
      (presentationPreset(normalized.config) ?? "default") !== block.styleKey
    ) {
      throw safeSectionValidationException("SECTION_CONFIG_VALIDATION_FAILED", [
        { code: "INVALID_CHOICE", path: "config.presentation.preset" }
      ]);
    }
    const result = await optimisticUpdate({
      id,
      expectedVersion: dto.expectedVersion,
      data: {
        defaultContentAr: normalized.contentAr,
        defaultContentEn: normalized.contentEn,
        defaultConfig: normalized.config,
        updatedById: actorId
      },
      updateMany: (args) => this.prisma.blockDefinition.updateMany(args),
      reload: (blockId) => this.get(blockId, permissions)
    });

    await this.audit.write({
      actorId,
      action: "block.defaults_update",
      entityType: "BlockDefinition",
      entityId: id,
      metadata: { expectedVersion: dto.expectedVersion, ...normalized.auditMetadata }
    });
    return result;
  }
}

function emptyUsage(): BlockUsage {
  return { templateCount: 0, pageCount: 0 };
}

function summaryItem(block: SummaryListBlock, usage: Map<string, BlockUsage>) {
  const {
    id,
    key,
    nameAr,
    nameEn,
    descriptionAr,
    descriptionEn,
    category,
    styleKey,
    status,
    version,
    updatedAt,
    widgetDefinition,
    widgetDefinitionId
  } = block;
  return {
    id,
    key,
    nameAr,
    nameEn,
    descriptionAr,
    descriptionEn,
    ...blockIdentityUpdate(block),
    category,
    styleKey,
    status,
    version,
    updatedAt,
    rendererDefinitionId: widgetDefinitionId,
    renderer: { key: widgetDefinition.key },
    usage: usage.get(id) ?? emptyUsage()
  };
}

function jsonObjectOrNull(value: Prisma.JsonValue): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
