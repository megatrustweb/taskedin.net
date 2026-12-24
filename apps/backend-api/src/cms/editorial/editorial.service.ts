import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import { AuditService } from "../../audit/audit.service.js";
import {
  PublicReadCacheService,
  PUBLIC_BOOTSTRAP_CACHE_KEY
} from "../../common/cache/public-read-cache.service.js";
import type { AuthenticatedStaff } from "../../common/decorators/current-staff.decorator.js";
import { featureCardData } from "../../content/feature-card-details.js";
import { blogPublicationDate } from "../../content/blog-publication-date.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { CustomCodeOwner } from "../composition/custom-code-instance-limit.js";
import { preserveArabicPaths } from "../pages/arabic-page-aliases.js";
import { updateEditorialBlog } from "../pages/editorial-page-record.js";
import { validatePageArtwork } from "../pages/page-assets.js";
import { pageMetadata } from "../pages/page-persistence.js";
import { PagePublicationService } from "../pages/page-publication.service.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { normalizeTemplateKey } from "../templates/templates.service.js";
import type { DiscardDraftDto, EditorialSaveDto } from "./editorial.dto.js";
import { writeSections } from "./editorial-sections.js";

type Tx = Prisma.TransactionClient;
const conflict = () =>
  new ConflictException({
    code: "COMPOSITION_CONFLICT",
    message: "The document or its draft changed. Reload before saving."
  });
function key(owner: CustomCodeOwner) {
  return owner.ownerType === "page" ? { pageId: owner.ownerId } : { templateId: owner.ownerId };
}
@Injectable()
export class EditorialService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PagePublicationService) private readonly publication: PagePublicationService,
    @Inject(SectionWriteValidationService)
    private readonly validation: SectionWriteValidationService,
    @Inject(PreviewMediaService) private readonly media: PreviewMediaService,
    @Inject(PublicReadCacheService) private readonly cache: PublicReadCacheService
  ) {}
  async read(owner: CustomCodeOwner) {
    const draft = await this.prisma.editorialDraft.findUnique({ where: key(owner) });
    if (!draft) return { version: 0 };
    const payload = draft.payload as unknown as EditorialSaveDto;
    const media = await this.media.forSections(
      (payload.sections ?? []).flatMap(({ id, value }) => (value ? [{ ...value, key: id }] : []))
    );
    return {
      id: draft.id,
      version: draft.version,
      updatedAt: draft.updatedAt,
      payload,
      media: [...media.values()].flat()
    };
  }

  async discard(owner: CustomCodeOwner, dto: DiscardDraftDto, actor: AuthenticatedStaff) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.editorialDraft.deleteMany({
        where: { ...key(owner), id: dto.draftId, version: dto.draftVersion }
      });
      if (result.count !== 1) throw conflict();
      await this.audit.write(
        {
          actorId: actor.id,
          action: owner.ownerType + ".discard_draft",
          entityId: owner.ownerId,
          entityType: owner.ownerType === "page" ? "Page" : "Template",
          metadata: { draftVersion: dto.draftVersion }
        },
        tx
      );
      return { version: 0 };
    });
  }

  async save(owner: CustomCodeOwner, dto: EditorialSaveDto, actor: AuthenticatedStaff) {
    const page = owner.ownerType === "page",
      id = owner.ownerId;
    const publish = dto.intent === "publish";
    const where = key(owner);
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          const table = page ? Prisma.sql`"Page"` : Prisma.sql`"Template"`;
          const [item] = await tx.$queryRaw<
            { version: number; status: string; purpose: string }[]
          >`SELECT version,status,purpose FROM ${table} WHERE id=${id} FOR UPDATE`;
          if (!item) throw new NotFoundException();
          const saved = await tx.editorialDraft.findUnique({
            where,
            select: { id: true, version: true, ownerVersion: true }
          });
          if (
            item.version !== dto.ownerVersion ||
            saved?.id !== dto.draftId ||
            (saved?.version ?? 0) !== dto.draftVersion ||
            (saved && saved.ownerVersion !== item.version)
          )
            throw conflict();
          if (page) {
            const domain =
              item.purpose === "FEATURE_DETAIL"
                ? "features"
                : item.purpose === "BLOG_POST"
                  ? "blog"
                  : null;
            if (
              publish &&
              (!actor.permissions.includes("pages.publish") ||
                (domain && !actor.permissions.includes(domain + ".publish")))
            )
              throw new ForbiddenException();
            if (
              dto.template ||
              (dto.blog && domain !== "blog") ||
              (dto.feature && domain !== "features")
            )
              throw new BadRequestException();
          } else if (dto.metadata || dto.blog || dto.feature) throw new BadRequestException();
          // Use the identical validation, FK constraints and normalization for saved drafts.
          // Only database writes are allowed between this savepoint and its rollback.
          const isolate = !publish && (item.status !== "DRAFT" || Boolean(saved));
          if (isolate) await tx.$executeRaw`SAVEPOINT editorial_validation`;
          const { pageData, codeChanges } = await writeSections(
            tx,
            owner,
            dto,
            actor,
            this.validation
          );
          if (page) await this.page(tx, id, dto, actor.id, pageData);
          else await this.template(tx, id, dto, actor.id);
          if (isolate) {
            await tx.$executeRaw`ROLLBACK TO SAVEPOINT editorial_validation`;
            const data = {
              ownerVersion: item.version,
              payload: JSON.parse(JSON.stringify(dto)) as Prisma.InputJsonObject,
              updatedById: actor.id
            };
            await tx.editorialDraft.upsert({
              where,
              create: { ...where, ...data },
              update: { ...data, version: { increment: 1 } }
            });
          } else if (saved) await tx.editorialDraft.delete({ where });
          await this.audit.write(
            {
              actorId: actor.id,
              action: owner.ownerType + (publish ? ".save_publish" : ".save_draft"),
              entityId: id,
              entityType: page ? "Page" : "Template",
              metadata: {
                ownerVersion: item.version,
                draftVersion: dto.draftVersion,
                sectionCount: dto.sections?.length ?? 0,
                ...(codeChanges.length ? { codeChanges } : {})
              }
            },
            tx
          );
          return { published: publish, version: isolate ? dto.draftVersion + 1 : 0 };
        },
        { timeout: 20000 }
      );
      if (publish) this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
      return result;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2002", "P2003", "P2025", "P2034"].includes(error.code)
      )
        throw conflict();
      throw error;
    }
  }

  private async page(
    tx: Tx,
    id: string,
    dto: EditorialSaveDto,
    actorId: string,
    composition: Prisma.PageUncheckedUpdateInput
  ) {
    const original = await tx.page.findUniqueOrThrow({
      where: { id },
      include: { blogPost: { select: { publishedAt: true } } }
    });
    if (dto.metadata) {
      if (dto.metadata.parentId === id) throw new BadRequestException();
      await validatePageArtwork(tx, dto.metadata);
    }
    const publish = dto.intent === "publish";
    const date =
      original.purpose === "BLOG_POST"
        ? blogPublicationDate(original, dto.blog?.publishedAt)
        : original.publishedAt;
    const status = publish
      ? {
          status: "PUBLISHED" as const,
          publishedAt: date ?? new Date(),
          scheduledAt: null
        }
      : { publishedAt: date ?? undefined };
    const data = dto.metadata ? pageMetadata(dto.metadata) : {};
    const page = await tx.page.update({
      where: { id, version: dto.ownerVersion },
      data: { ...composition, ...data, ...status, version: { increment: 1 }, updatedById: actorId }
    });
    if (dto.metadata) await preserveArabicPaths(tx, original, page, actorId);
    if (dto.feature) {
      const { categoryId } = dto.feature;
      const details = { ...(await featureCardData(tx, dto.feature)), categoryId };
      await tx.feature.upsert({
        where: { pageId: id },
        create: { ...details, pageId: id },
        update: details
      });
    }
    if (dto.blog) await updateEditorialBlog(tx, page, dto.blog, actorId);
    if (page.purpose === "BLOG_POST") {
      const { titleAr, titleEn, slugAr, slugEn, canonicalUrlAr, canonicalUrlEn, indexable } = page;
      await tx.blogPost.updateMany({
        where: { pageId: id },
        data: {
          ...status,
          ...(dto.metadata
            ? { titleAr, titleEn, slugAr, slugEn, canonicalUrlAr, canonicalUrlEn, indexable }
            : {}),
          updatedById: actorId
        }
      });
    }
    if (publish) await this.publication.validateMany([id], tx);
  }

  private async template(tx: Tx, id: string, dto: EditorialSaveDto, actorId: string) {
    const template = await tx.template.findUniqueOrThrow({
      where: { id },
      include: { _count: { select: { sourcePages: true } } }
    });
    const metadata = dto.template;
    const key = metadata ? normalizeTemplateKey(metadata.key) : template.key;
    if (
      (template.isSystem && key !== template.key) ||
      (metadata && template._count.sourcePages && metadata.purpose !== template.purpose)
    )
      throw new BadRequestException("Template identity is in use.");
    await tx.template.update({
      where: { id, version: dto.ownerVersion },
      data: {
        ...metadata,
        key,
        status: dto.intent === "publish" ? "ACTIVE" : undefined,
        revision: { increment: 1 },
        version: { increment: 1 },
        updatedById: actorId
      }
    });
  }
}
