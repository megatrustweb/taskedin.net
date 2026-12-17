import { listPages, pageOptions, slugAvailability } from "./page-queries.js";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { featureDetailTemplates } from "@taskedin/shared-types-validation";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  PublicReadCacheService
} from "../../common/cache/public-read-cache.service.js";
import { CompositionSnapshotService } from "../composition/composition-snapshot.service.js";
import { nullableJsonInput } from "../composition/page-section-mutations.js";
import { optimisticUpdate } from "../shared/optimistic-update.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { newPageMetadata, validatePageArtwork } from "./page-assets.js";
import { preserveArabicPaths } from "./arabic-page-aliases.js";
import { previewPageData } from "./page-preview.js";
import type {
  BulkPageStatusDto,
  CreatePageDto,
  ListPagesQueryDto,
  PageMetadataDto,
  UpdateBlogPageTaxonomyDto,
  UpdatePageDto
} from "./dto/pages.dto.js";
import {
  createEditorialRecord,
  editorialPageDefaults,
  updateEditorialBlog,
  type EditorialPageInput
} from "./editorial-page-record.js";
import { PagePublicationService } from "./page-publication.service.js";
import { normalizePage, pageEditorInclude, pageMetadata } from "./page-persistence.js";

const retiredPagePathSegments = new Set(["tree", "drafts"]);

@Injectable()
export class PagesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CompositionSnapshotService)
    private readonly snapshots: CompositionSnapshotService,
    @Inject(PagePublicationService)
    private readonly publication: PagePublicationService,
    @Inject(PreviewMediaService) private readonly previewMedia: PreviewMediaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PublicReadCacheService)
    private readonly publicReadCache: PublicReadCacheService
  ) {}

  list(filters: ListPagesQueryDto, permissions?: readonly string[]) {
    return listPages(this.prisma, filters, permissions);
  }
  options(permissions?: readonly string[]) {
    return pageOptions(this.prisma, permissions);
  }

  async get(id: string) {
    if (retiredPagePathSegments.has(id.toLowerCase())) {
      throw new NotFoundException("Page not found.");
    }
    const page = await this.prisma.page.findUnique({ where: { id }, include: pageEditorInclude });
    if (!page) throw new NotFoundException("Page not found.");
    return normalizePage(page);
  }

  slugAvailability(value: string, language: "ar" | "en", excludeId?: string) {
    return slugAvailability(this.prisma, value, language, excludeId);
  }
  async create(dto: CreatePageDto, actorId?: string) {
    return this.createWithTemplate(dto, { id: dto.templateId }, actorId);
  }

  createEditorial(editorial: EditorialPageInput, actorId?: string) {
    const templateId = editorial.scope === "features" ? editorial.input.templateId : undefined;
    return this.createWithTemplate(
      editorial.input,
      templateId ? { id: templateId } : { key: editorialPageDefaults[editorial.scope].template },
      actorId,
      editorial
    );
  }

  private async createWithTemplate(
    dto: PageMetadataDto,
    where: Prisma.TemplateWhereUniqueInput,
    actorId?: string,
    editorial?: EditorialPageInput
  ) {
    await this.assertUniqueSlugs(dto.slugAr, dto.slugEn);
    const template = await this.prisma.template.findUnique({
      where,
      include: {
        sections: {
          orderBy: [{ ordering: "asc" }, { id: "asc" }],
          include: { blockDefinition: { select: { widgetDefinitionId: true } } }
        }
      }
    });
    if (!template || template.status !== "ACTIVE" || !template.purpose) {
      throw new BadRequestException("Select an active page template with a purpose.");
    }
    if (
      editorial?.scope === "features" &&
      editorial.input.templateId &&
      (!template.isSystem || !featureDetailTemplates.some(({ key }) => key === template.key))
    ) {
      throw new BadRequestException("Select one of the Feature Detail templates.");
    }
    const defaults = editorial ? editorialPageDefaults[editorial.scope] : undefined;
    if (
      defaults
        ? template.purpose !== defaults.purpose
        : ["FEATURE_DETAIL", "BLOG_POST"].includes(template.purpose)
    ) {
      throw new BadRequestException("Create this content from its Features or Blogs editor.");
    }
    const result = await this.prisma.$transaction(async (transaction) => {
      const parent =
        defaults &&
        (await transaction.page.findMany({
          where: { purpose: defaults.parent, parentId: null, status: { not: "ARCHIVED" } },
          select: { id: true },
          take: 2
        }));
      if (parent && parent.length !== 1)
        throw new BadRequestException("An active, unique collection index page is required.");
      const metadata = await newPageMetadata(transaction, dto);
      const page = await transaction.page.create({
        data: {
          ...metadata,
          ...(parent ? { parentId: parent[0]!.id } : {}),
          purpose: template.purpose,
          sourceTemplateId: template.id,
          sourceTemplateRevision: template.revision,
          compositionMode: "TEMPLATE",
          createdById: actorId,
          updatedById: actorId
        }
      });
      const sections = template.sections.map((section) => {
        const snapshot = this.snapshots.fromTemplateSection(section);
        return {
          pageId: page.id,
          widgetDefinitionId: section.blockDefinition.widgetDefinitionId,
          blockDefinitionId: section.blockDefinitionId,
          sourceTemplateId: template.id,
          sourceTemplateSectionId: section.id,
          contentAr: snapshot.contentAr as Prisma.InputJsonObject,
          contentEn: snapshot.contentEn as Prisma.InputJsonObject,
          config: nullableJsonInput(snapshot.config),
          ordering: section.ordering,
          status: section.status,
          createdById: actorId,
          updatedById: actorId
        };
      });
      if (sections.length > 0) await transaction.pageWidget.createMany({ data: sections });
      if (editorial) await createEditorialRecord(transaction, page, editorial, actorId);
      await this.audit.write(
        { actorId, action: "page.create", entityType: "Page", entityId: page.id },
        transaction
      );
      return transaction.page.findUniqueOrThrow({
        where: { id: page.id },
        include: pageEditorInclude
      });
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return normalizePage(result);
  }

  async blogSettings(id: string) {
    const page = await this.prisma.page.findUnique({
      where: { id },
      select: { purpose: true, blogPost: { include: { tags: { include: { tag: true } } } } }
    });
    if (page?.purpose !== "BLOG_POST") throw new NotFoundException("Blog page not found.");
    return { post: page.blogPost };
  }

  async editBlogTaxonomy(id: string, dto: UpdateBlogPageTaxonomyDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const page = await tx.page.findUnique({ where: { id } });
      if (page?.purpose !== "BLOG_POST") throw new NotFoundException("Blog page not found.");
      const updated = await tx.page.updateMany({
        where: { id, version: dto.expectedVersion },
        data: { version: { increment: 1 }, updatedById: actorId }
      });
      if (updated.count !== 1)
        throw new ConflictException({
          code: "VERSION_CONFLICT",
          message: "Reload the article before saving."
        });
      const post = await updateEditorialBlog(tx, page, dto, actorId);
      await this.audit.write(
        { actorId, action: "blog_post.taxonomy", entityType: "BlogPost", entityId: post.id },
        tx
      );
      return post;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async update(id: string, dto: UpdatePageDto, actorId?: string) {
    await this.assertUniqueSlugs(dto.slugAr, dto.slugEn, id);
    const metadata = pageMetadata(dto);
    const result = await this.prisma.$transaction(async (tx) => {
      const previous = await tx.page.findUnique({ where: { id } });
      if (!previous) throw new NotFoundException("Page not found.");
      await validatePageArtwork(tx, dto);
      const page = await optimisticUpdate({
        id,
        expectedVersion: dto.expectedVersion,
        data: { ...metadata, updatedById: actorId },
        updateMany: (args) => tx.page.updateMany(args),
        reload: async () =>
          normalizePage(
            await tx.page.findUniqueOrThrow({ where: { id }, include: pageEditorInclude })
          )
      });
      await preserveArabicPaths(tx, previous, page, actorId);
      if (page.purpose === "BLOG_POST") {
        const keys = [
          "titleAr",
          "titleEn",
          "slugAr",
          "slugEn",
          "canonicalUrlAr",
          "canonicalUrlEn",
          "indexable"
        ] as const;
        const changed = keys.filter((key) => previous[key] !== metadata[key]);
        if (changed.length) {
          await tx.blogPost.updateMany({
            where: { pageId: id },
            data: {
              ...Object.fromEntries(changed.map((key) => [key, metadata[key]])),
              updatedById: actorId
            }
          });
        }
      }
      await this.audit.write(
        {
          actorId,
          action: "page.update",
          entityType: "Page",
          entityId: id,
          metadata: { expectedVersion: dto.expectedVersion }
        },
        tx
      );
      return page;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  private async authorizePublication(ids: string[], permissions?: string[]) {
    if (!permissions) return;
    const rows = await this.prisma.page.findMany({
      where: { id: { in: ids } },
      select: { purpose: true }
    });
    if (
      rows.some(
        ({ purpose }) =>
          (purpose === "FEATURE_DETAIL" && !permissions.includes("features.publish")) ||
          (purpose === "BLOG_POST" && !permissions.includes("blog.publish"))
      )
    )
      throw new ForbiddenException();
  }

  async bulkStatus(dto: BulkPageStatusDto, actorId?: string, permissions?: string[]) {
    await this.authorizePublication(dto.ids, permissions);
    const status = {
      status: dto.status,
      publishedAt: dto.status === "PUBLISHED" ? new Date() : undefined,
      scheduledAt: null
    };
    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.status === "PUBLISHED") await this.publication.validateMany(dto.ids, tx);
      const pages = await tx.page.updateMany({
        where: { id: { in: dto.ids } },
        data: {
          ...status,
          updatedById: actorId,
          version: { increment: 1 }
        }
      });
      await tx.blogPost.updateMany({
        where: { pageId: { in: dto.ids }, page: { purpose: "BLOG_POST" } },
        data: { ...status, updatedById: actorId }
      });
      await this.audit.write(
        {
          actorId,
          action: dto.status === "PUBLISHED" ? "page.bulk_publish" : "page.bulk_unpublish",
          entityType: "Page",
          metadata: { ids: dto.ids, updatedCount: pages.count }
        },
        tx
      );
      return pages;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return { updatedCount: result.count };
  }

  publish(id: string, actorId?: string, permissions?: string[]) {
    return this.changePublication(id, "PUBLISHED", actorId, permissions);
  }

  unpublish(id: string, actorId?: string, permissions?: string[]) {
    return this.changePublication(id, "DRAFT", actorId, permissions);
  }

  private async changePublication(
    id: string,
    next: "DRAFT" | "PUBLISHED",
    actorId?: string,
    permissions?: string[]
  ) {
    await this.authorizePublication([id], permissions);
    const status = {
      status: next,
      publishedAt: next === "PUBLISHED" ? new Date() : undefined,
      scheduledAt: null
    };
    const result = await this.prisma.$transaction(async (tx) => {
      if (next === "PUBLISHED") await this.publication.validateMany([id], tx);
      const page = await tx.page.update({
        where: { id },
        data: { ...status, updatedById: actorId, version: { increment: 1 } }
      });
      if (page.purpose === "BLOG_POST") {
        await tx.blogPost.updateMany({
          where: { pageId: id },
          data: { ...status, updatedById: actorId }
        });
      }
      await this.audit.write(
        {
          actorId,
          action: next === "PUBLISHED" ? "page.publish" : "page.unpublish",
          entityType: "Page",
          entityId: id
        },
        tx
      );
      return page;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async previewData(id: string, permissions: readonly string[]) {
    return previewPageData(this.prisma, this.previewMedia, await this.get(id), permissions);
  }

  private async assertUniqueSlugs(slugAr: string, slugEn: string, excludeId?: string) {
    const [arabic, english] = await Promise.all([
      this.slugAvailability(slugAr, "ar", excludeId),
      this.slugAvailability(slugEn, "en", excludeId)
    ]);
    if (arabic.available && english.available) return;
    throw new ConflictException({
      code: "PAGE_SLUG_EXISTS",
      message: "One or more page slugs are already in use.",
      fields: {
        slugAr: arabic.available ? undefined : "This Arabic slug is already in use.",
        slugEn: english.available ? undefined : "This English slug is already in use."
      }
    });
  }
}
