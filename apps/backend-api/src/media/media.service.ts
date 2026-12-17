import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { MEDIA_STORAGE, type MediaStorage } from "@taskedin/media";
import type { MediaCategory, Prisma } from "@taskedin/database/client";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { UploadPolicyService } from "../system/upload-policy.js";
import { assertUnusedLinkedImages, withRemovableFiles } from "./linked-image-usage.js";
import type {
  BulkMediaActionDto,
  CreateMediaFolderDto,
  CreateMediaMetadataDto,
  DeleteMediaFolderDto,
  EditMediaImageDto,
  ListMediaQueryDto,
  MediaFileTypeValue,
  UpdateMediaFolderDto,
  UpdateMediaMetadataDto,
  UploadMediaDto
} from "./dto/media.dto.js";
import type { UploadedTempMediaFile } from "./media-upload-temp.js";
import { allowedMediaPolicies } from "./media-formats.js";
import { MediaFolders } from "./media-folders.js";
import { editMediaImage } from "./media-image-edit.js";
import { localizedMediaMetadata, uploadMedia, validateMediaSize } from "./media-upload.js";
import { collectMediaUsages } from "./media-usages.js";
export { MAX_MEDIA_UPLOAD_BYTES, acceptedMediaMimeTypes } from "./media-formats.js";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mediaFileType(mimeType: string): MediaFileTypeValue {
  return allowedMediaPolicies.get(mimeType)?.fileType ?? "DOCUMENT";
}

/** The API entry point keeps list and location filters identical for paginated pickers. */
@Injectable()
export class MediaService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly audit: AuditService,
    @Inject(MEDIA_STORAGE)
    private readonly storage: MediaStorage,
    @Inject(UploadPolicyService) private readonly uploadPolicy?: UploadPolicyService
  ) {
    this.folderTree = new MediaFolders(prisma, audit, storage);
  }

  private readonly folderTree: MediaFolders;

  async list(filters: ListMediaQueryDto) {
    const where = await this.mediaWhere(filters);
    const totalItems = await this.prisma.mediaFile.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));
    const page = Math.min(filters.page, totalPages);
    const orderBy = this.mediaOrder(filters.sort);
    const items = await this.prisma.mediaFile.findMany({
      where,
      include: { folder: true },
      orderBy,
      skip: (page - 1) * filters.pageSize,
      take: filters.pageSize
    });

    return {
      items: items.map((item) => ({ ...item, fileType: mediaFileType(item.mimeType) })),
      pagination: {
        page,
        pageSize: filters.pageSize,
        totalItems,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages
      }
    };
  }

  async location(id: string, filters: ListMediaQueryDto) {
    const items = await this.prisma.mediaFile.findMany({
      where: await this.mediaWhere(filters),
      orderBy: this.mediaOrder(filters.sort),
      select: { id: true }
    });
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return { found: false, page: 1, index: -1 };
    return {
      found: true,
      page: Math.floor(index / filters.pageSize) + 1,
      index: index % filters.pageSize
    };
  }

  async options() {
    const items = await this.prisma.mediaFile.findMany({
      where: { deletedAt: null },
      include: { folder: true },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }]
    });
    return items.map((item) => ({ ...item, fileType: mediaFileType(item.mimeType) }));
  }

  async get(id: string) {
    const item = await this.prisma.mediaFile.findFirst({
      where: { id, deletedAt: null },
      include: { folder: true }
    });
    if (!item) throw new NotFoundException("Media file not found.");
    return { ...item, fileType: mediaFileType(item.mimeType) };
  }

  async usages(id: string) {
    await this.get(id);
    return collectMediaUsages(this.prisma, id);
  }

  async editImage(id: string, dto: EditMediaImageDto, actorId?: string) {
    const item = await this.get(id);
    const { prisma, audit, storage, uploadPolicy } = this;
    return editMediaImage({ prisma, audit, storage, uploadPolicy }, item, dto, actorId);
  }

  async create(dto: CreateMediaMetadataDto, actorId?: string) {
    validateMediaSize(dto.mimeType, dto.fileSize);
    await this.uploadPolicy?.check(dto.mimeType, dto.fileSize);
    await this.folderTree.assertExists(dto.folderId);
    const result = await this.prisma.mediaFile.create({
      data: {
        ...dto,
        category: dto.category as MediaCategory,
        uploadedById: actorId,
        createdById: actorId,
        updatedById: actorId
      }
    });
    await this.audit.write({
      actorId,
      action: "media.create_metadata",
      entityType: "MediaFile",
      entityId: result.id
    });
    return result;
  }

  async upload(file: UploadedTempMediaFile | undefined, details: UploadMediaDto, actorId?: string) {
    const { prisma, audit, storage, uploadPolicy, folderTree } = this;
    return uploadMedia(
      { prisma, audit, storage, uploadPolicy, folders: folderTree },
      file,
      details,
      actorId
    );
  }

  async update(id: string, dto: UpdateMediaMetadataDto, actorId?: string) {
    await this.get(id);
    await this.folderTree.assertExists(dto.folderId ?? undefined);
    if (dto.fileName !== undefined && !dto.fileName.trim()) {
      throw new BadRequestException("File name cannot be empty.");
    }
    const data: Prisma.MediaFileUncheckedUpdateInput = {
      fileName: dto.fileName?.trim(),
      folderId: dto.folderId,
      ...localizedMediaMetadata(dto),
      updatedById: actorId
    };
    const result = await this.prisma.mediaFile.update({ where: { id }, data });
    await this.audit.write({
      actorId,
      action: "media.update_metadata",
      entityType: "MediaFile",
      entityId: id
    });
    return result;
  }

  async remove(id: string, actorId?: string) {
    await this.get(id);
    const result = await withRemovableFiles(this.prisma, [id], (tx) =>
      tx.mediaFile.update({
        where: { id },
        data: { deletedAt: new Date(), updatedById: actorId }
      })
    );
    await this.audit.write({
      actorId,
      action: "media.soft_delete",
      entityType: "MediaFile",
      entityId: id
    });
    return result;
  }

  async removePermanently(id: string, actorId?: string) {
    const item = await this.prisma.mediaFile.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("Media file not found.");
    if (!item.deletedAt) {
      await withRemovableFiles(this.prisma, [id], (tx) =>
        tx.mediaFile.update({
          where: { id },
          data: { deletedAt: new Date(), updatedById: actorId }
        })
      );
    } else {
      await assertUnusedLinkedImages(this.prisma, [id]);
    }
    await this.storage.delete(item.storageKey);
    await this.prisma.mediaFile.delete({ where: { id } });
    await this.audit.write({
      actorId,
      action: "media.delete_permanently",
      entityType: "MediaFile",
      entityId: id,
      metadata: { fileName: item.fileName, storageKey: item.storageKey }
    });
    return { id };
  }

  async bulkAction(dto: BulkMediaActionDto, actorId?: string) {
    if (dto.action === "MOVE") {
      await this.folderTree.assertExists(dto.folderId ?? undefined);
      const result = await this.prisma.mediaFile.updateMany({
        where: { id: { in: dto.ids }, deletedAt: null },
        data: { folderId: dto.folderId ?? null, updatedById: actorId }
      });
      await this.audit.write({
        actorId,
        action: "media.bulk_move",
        entityType: "MediaFile",
        metadata: { count: result.count, folderId: dto.folderId ?? null }
      });
      return { updatedCount: result.count };
    }

    await assertUnusedLinkedImages(this.prisma, dto.ids);
    let deletedCount = 0;
    for (const id of dto.ids) {
      const item = await this.prisma.mediaFile.findUnique({ where: { id } });
      if (!item) continue;
      await this.removePermanently(id, actorId);
      deletedCount += 1;
    }
    return { deletedCount };
  }

  folders() {
    return this.folderTree.list();
  }

  createFolder(dto: CreateMediaFolderDto, actorId?: string) {
    return this.folderTree.create(dto, actorId);
  }

  updateFolder(id: string, dto: UpdateMediaFolderDto, actorId?: string) {
    return this.folderTree.update(id, dto, actorId);
  }

  deleteFolder(id: string, dto: DeleteMediaFolderDto, actorId?: string) {
    return this.folderTree.remove(id, dto, actorId);
  }

  private mediaOrder(sort: ListMediaQueryDto["sort"]): Prisma.MediaFileOrderByWithRelationInput[] {
    if (sort === "updated-asc") return [{ updatedAt: "asc" }, { id: "asc" }];
    if (sort === "name-asc") return [{ fileName: "asc" }, { id: "asc" }];
    if (sort === "name-desc") return [{ fileName: "desc" }, { id: "asc" }];
    return [{ updatedAt: "desc" }, { id: "asc" }];
  }

  private async mediaWhere(filters: ListMediaQueryDto): Promise<Prisma.MediaFileWhereInput> {
    const search = filters.search || undefined;
    return {
      deletedAt: null,
      folderId: await this.resolveFolderFilter(filters.folder),
      category: filters.categories?.length
        ? { in: filters.categories as MediaCategory[] }
        : undefined,
      ...(filters.fileType === "IMAGE" ? { mimeType: { startsWith: "image/" } } : {}),
      ...(filters.fileType === "VIDEO" ? { mimeType: { startsWith: "video/" } } : {}),
      ...(filters.fileType === "DOCUMENT"
        ? {
            NOT: [{ mimeType: { startsWith: "image/" } }, { mimeType: { startsWith: "video/" } }]
          }
        : {}),
      OR: search
        ? [
            { fileName: { contains: search, mode: "insensitive" } },
            { titleAr: { contains: search, mode: "insensitive" } },
            { titleEn: { contains: search, mode: "insensitive" } },
            { altTextAr: { contains: search, mode: "insensitive" } },
            { altTextEn: { contains: search, mode: "insensitive" } },
            { captionAr: { contains: search, mode: "insensitive" } },
            { captionEn: { contains: search, mode: "insensitive" } },
            { descriptionAr: { contains: search, mode: "insensitive" } },
            { descriptionEn: { contains: search, mode: "insensitive" } }
          ]
        : undefined
    };
  }

  private async resolveFolderFilter(folder: string | undefined) {
    if (!folder || folder === "all") return undefined;
    if (folder === "root") return null;
    if (!uuidPattern.test(folder)) throw new BadRequestException("Invalid media folder filter.");
    await this.folderTree.assertExists(folder);
    return folder;
  }
}
