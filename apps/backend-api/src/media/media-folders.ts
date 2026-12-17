import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import type { MediaStorage } from "@taskedin/media";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type {
  CreateMediaFolderDto,
  DeleteMediaFolderDto,
  UpdateMediaFolderDto
} from "./dto/media.dto.js";
import { withRemovableFiles } from "./linked-image-usage.js";

/** Own the folder hierarchy, including cycle checks and child promotion on removal. */
export class MediaFolders {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: MediaStorage
  ) {}

  async list() {
    const [items, unfiledCount, totalCount] = await Promise.all([
      this.prisma.mediaFolder.findMany({
        include: {
          _count: { select: { mediaFiles: { where: { deletedAt: null } } } },
          parent: true
        },
        orderBy: [{ name: "asc" }, { id: "asc" }]
      }),
      this.prisma.mediaFile.count({ where: { deletedAt: null, folderId: null } }),
      this.prisma.mediaFile.count({ where: { deletedAt: null } })
    ]);
    return { items, totalCount, unfiledCount };
  }

  async create(dto: CreateMediaFolderDto, actorId?: string) {
    if (!dto.name) throw new BadRequestException("Folder name is required.");
    await this.assertExists(dto.parentId);
    await this.assertUniqueFolderName(dto.name, dto.parentId ?? null);
    try {
      const result = await this.prisma.mediaFolder.create({
        data: {
          name: dto.name,
          parentId: dto.parentId,
          createdById: actorId,
          updatedById: actorId
        }
      });
      await this.audit.write({
        actorId,
        action: "media_folder.create",
        entityType: "MediaFolder",
        entityId: result.id
      });
      return result;
    } catch (error) {
      this.rethrowFolderConflict(error);
    }
  }

  async update(id: string, dto: UpdateMediaFolderDto, actorId?: string) {
    const folder = await this.prisma.mediaFolder.findUnique({ where: { id } });
    if (!folder) throw new NotFoundException("Media folder not found.");
    if (dto.name !== undefined && !dto.name) {
      throw new BadRequestException("Folder name is required.");
    }
    if (dto.parentId !== undefined) {
      await this.assertFolderDestination(dto.parentId ?? undefined, id);
    }
    await this.assertUniqueFolderName(
      dto.name ?? folder.name,
      dto.parentId === undefined ? folder.parentId : dto.parentId,
      id
    );
    try {
      const result = await this.prisma.mediaFolder.update({
        where: { id },
        data: { name: dto.name, parentId: dto.parentId, updatedById: actorId }
      });
      await this.audit.write({
        actorId,
        action: "media_folder.update",
        entityType: "MediaFolder",
        entityId: id
      });
      return result;
    } catch (error) {
      this.rethrowFolderConflict(error);
    }
  }

  async remove(id: string, dto: DeleteMediaFolderDto, actorId?: string) {
    const folder = await this.prisma.mediaFolder.findUnique({ where: { id } });
    if (!folder) throw new NotFoundException("Media folder not found.");
    const mode = dto.mode ?? "MOVE_CONTENTS";

    if (mode === "DELETE_CONTENTS") {
      // Reserve the full subtree before deleting any bytes, including nested files.
      const hierarchy = await this.prisma.mediaFolder.findMany({
        select: { id: true, parentId: true }
      });
      const folderIds = [id];
      const folderIdSet = new Set(folderIds);
      for (let index = 0; index < folderIds.length; index += 1) {
        const parentId = folderIds[index];
        for (const candidate of hierarchy) {
          if (candidate.parentId === parentId && !folderIdSet.has(candidate.id)) {
            folderIdSet.add(candidate.id);
            folderIds.push(candidate.id);
          }
        }
      }
      const mediaFiles = await this.prisma.mediaFile.findMany({
        where: { folderId: { in: folderIds } },
        select: { id: true, storageKey: true }
      });

      const mediaIds = mediaFiles.map((item) => item.id);
      await withRemovableFiles(this.prisma, mediaIds, (tx) =>
        tx.mediaFile.updateMany({
          where: { id: { in: mediaIds } },
          data: { deletedAt: new Date() }
        })
      );
      for (const item of mediaFiles) {
        await this.storage.delete(item.storageKey);
      }

      await this.prisma.$transaction([
        this.prisma.mediaFile.deleteMany({
          where: { id: { in: mediaFiles.map((item) => item.id) } }
        }),
        this.prisma.mediaFolder.deleteMany({ where: { id: { in: folderIds } } })
      ]);
      await this.audit.write({
        actorId,
        action: "media_folder.delete_with_contents",
        entityType: "MediaFolder",
        entityId: id,
        metadata: {
          deletedFileCount: mediaFiles.length,
          deletedFolderCount: folderIds.length
        }
      });
      return {
        id,
        deletedFileCount: mediaFiles.length,
        deletedFolderCount: folderIds.length
      };
    }

    const destinationFolderId =
      dto.destinationFolderId === undefined ? folder.parentId : dto.destinationFolderId;
    await this.assertFolderDestination(destinationFolderId ?? undefined, id);
    const childFolders = await this.prisma.mediaFolder.findMany({
      where: { parentId: id },
      select: { id: true, name: true }
    });
    const destinationSiblings = await this.prisma.mediaFolder.findMany({
      where: { parentId: destinationFolderId ?? null, id: { not: id } },
      select: { id: true, name: true }
    });
    // Reserve each name as it is chosen so promoted siblings cannot collide.
    const reservedNames = new Set(destinationSiblings.map((sibling) => sibling.name));
    const renamedChildren = childFolders.flatMap((child) => {
      const name = this.availableFolderName(child.name, reservedNames);
      reservedNames.add(name);
      return name === child.name ? [] : [{ ...child, name }];
    });
    const renamedChildIds = renamedChildren.map((child) => child.id);

    try {
      const operations = [
        this.prisma.mediaFile.updateMany({
          where: { folderId: id },
          data: { folderId: destinationFolderId ?? null, updatedById: actorId }
        }),
        this.prisma.mediaFolder.updateMany({
          where: {
            parentId: id,
            id: renamedChildIds.length ? { notIn: renamedChildIds } : undefined
          },
          data: { parentId: destinationFolderId ?? null, updatedById: actorId }
        }),
        ...renamedChildren.map((child) =>
          this.prisma.mediaFolder.update({
            where: { id: child.id },
            data: {
              name: child.name,
              parentId: destinationFolderId ?? null,
              updatedById: actorId
            }
          })
        ),
        this.prisma.mediaFolder.delete({ where: { id } })
      ];
      await this.prisma.$transaction(operations);
    } catch (error) {
      this.rethrowFolderConflict(error);
    }
    await this.audit.write({
      actorId,
      action: "media_folder.delete",
      entityType: "MediaFolder",
      entityId: id,
      metadata: {
        destinationFolderId: destinationFolderId ?? null,
        mode,
        renamedChildFolders: renamedChildren.map((child) => ({ id: child.id, name: child.name }))
      }
    });
    return { id };
  }

  private availableFolderName(name: string, reservedNames: ReadonlySet<string>): string {
    if (!reservedNames.has(name)) return name;
    for (let index = 2; index < 10_000; index += 1) {
      const suffix = ` (${index})`;
      const candidate = `${name.slice(0, Math.max(1, 80 - suffix.length)).trimEnd()}${suffix}`;
      if (!reservedNames.has(candidate)) return candidate;
    }
    throw new ConflictException("Unable to create a unique folder name at the destination.");
  }

  async assertExists(folderId: string | undefined): Promise<void> {
    if (!folderId) return;
    const folder = await this.prisma.mediaFolder.findUnique({
      where: { id: folderId },
      select: { id: true }
    });
    if (!folder) throw new NotFoundException("Media folder not found.");
  }

  private async assertFolderDestination(
    destinationId: string | undefined,
    movingFolderId: string
  ): Promise<void> {
    if (!destinationId) return;
    let currentId: string | null = destinationId;
    const visited = new Set<string>();
    while (currentId) {
      if (currentId === movingFolderId) {
        throw new BadRequestException("A folder cannot be moved into itself or its descendants.");
      }
      if (visited.has(currentId)) throw new BadRequestException("Invalid media folder hierarchy.");
      visited.add(currentId);
      const current: { parentId: string | null } | null = await this.prisma.mediaFolder.findUnique({
        where: { id: currentId },
        select: { parentId: true }
      });
      if (!current) throw new NotFoundException("Destination media folder not found.");
      currentId = current.parentId;
    }
  }

  private async assertUniqueFolderName(
    name: string,
    parentId: string | null,
    excludedId?: string
  ): Promise<void> {
    const duplicate = await this.prisma.mediaFolder.findFirst({
      where: {
        id: excludedId ? { not: excludedId } : undefined,
        name,
        parentId
      },
      select: { id: true }
    });
    if (duplicate) throw new ConflictException("A folder with this name already exists here.");
  }

  private rethrowFolderConflict(error: unknown): never {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new ConflictException("A folder with this name already exists here.");
    }
    throw error;
  }
}
