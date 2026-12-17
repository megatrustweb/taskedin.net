import { ConflictException } from "@nestjs/common";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";
import type { AuditService } from "../../audit/audit.service.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { optimisticUpdate } from "../shared/optimistic-update.js";
import type { SetBlockStatusDto } from "./dto/blocks.dto.js";

export function setBlockStatus(
  prisma: PrismaService,
  audit: AuditService,
  id: string,
  dto: SetBlockStatusDto,
  actorId: string
) {
  return prisma.$transaction(async (tx) => {
    // Unlike snapshot-based renderers, published Custom Code depends on the live block status.
    if (
      dto.status === "ARCHIVED" &&
      (await tx.blockDefinition.findFirst({
        where: {
          id,
          widgetDefinition: { key: CUSTOM_CODE_RENDERER_KEY },
          pageWidgets: { some: { status: "ACTIVE", page: { status: "PUBLISHED" } } }
        },
        select: { id: true }
      }))
    )
      throw new ConflictException({
        code: "BLOCK_IN_USE_PUBLIC_CODE",
        message:
          "Remove active Custom Code sections from published pages before archiving this block."
      });
    const result = await optimisticUpdate({
      id,
      expectedVersion: dto.expectedVersion,
      data: { status: dto.status, updatedById: actorId },
      updateMany: (args) => tx.blockDefinition.updateMany(args),
      reload: (blockId) =>
        tx.blockDefinition.findUniqueOrThrow({
          where: { id: blockId },
          select: { id: true, status: true, version: true }
        })
    });
    await audit.write(
      {
        actorId,
        action: "block.status_update",
        entityType: "BlockDefinition",
        entityId: id,
        metadata: {
          expectedVersion: dto.expectedVersion,
          status: result.status,
          version: result.version
        }
      },
      tx
    );
    return result;
  });
}
