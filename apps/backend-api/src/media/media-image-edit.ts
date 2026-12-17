import { BadRequestException } from "@nestjs/common";
import type { MediaFile } from "@taskedin/database/client";
import type { MediaStorage } from "@taskedin/media";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import sharp from "sharp";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { UploadPolicyService } from "../system/upload-policy.js";
import type { EditMediaImageDto, EditMediaImageOperationDto } from "./dto/media.dto.js";
import { allowedMediaPolicies, editableRasterMimeTypes } from "./media-formats.js";

interface ImageEditServices {
  prisma: PrismaService;
  audit: AuditService;
  storage: MediaStorage;
  uploadPolicy?: UploadPolicyService;
}

/** Apply operations in preview order and persist either a replacement or a separate copy. */
export async function editMediaImage(
  { prisma, audit, storage, uploadPolicy }: ImageEditServices,
  item: MediaFile,
  dto: EditMediaImageDto,
  actorId?: string
) {
  const { id } = item;
  if (!editableRasterMimeTypes.has(item.mimeType)) {
    throw new BadRequestException(
      "This image format cannot be edited. Use JPEG, PNG, WebP, AVIF, or TIFF."
    );
  }
  const source = Buffer.from(await storage.read(item.storageKey));
  const operations = dto.operations?.length ? dto.operations : [dto];
  let output: Buffer = source;
  try {
    for (const operation of operations) {
      output = await applyImageOperation(output, operation);
    }
  } catch (error) {
    throw new BadRequestException(
      error instanceof Error
        ? `Unable to process image: ${error.message}`
        : "Unable to process image."
    );
  }
  const metadata = await sharp(output).metadata();
  await uploadPolicy?.check(item.mimeType, output.byteLength);

  if (dto.saveMode === "REPLACE") {
    await storage.put({
      storageKey: item.storageKey,
      bytes: output,
      contentType: item.mimeType
    });
    // A failed metadata update must restore the source bytes under the same key.
    let result;
    try {
      result = await prisma.mediaFile.update({
        where: { id },
        data: {
          fileSize: output.byteLength,
          width: metadata.width,
          height: metadata.height,
          updatedById: actorId
        },
        include: { folder: true }
      });
    } catch (error) {
      try {
        await storage.put({
          storageKey: item.storageKey,
          bytes: source,
          contentType: item.mimeType
        });
      } catch (restoreError) {
        throw new AggregateError(
          [error, restoreError],
          "Database update failed and the original media object could not be restored.",
          { cause: restoreError }
        );
      }
      throw error;
    }
    await audit.write({
      actorId,
      action: "media.image_replace",
      entityType: "MediaFile",
      entityId: id
    });
    return { ...result, fileType: "IMAGE" as const };
  }

  const extension =
    extname(item.storageKey) || allowedMediaPolicies.get(item.mimeType)?.extension || ".img";
  const stored = await storage.put({
    storageKey: `media/${randomUUID()}${extension}`,
    bytes: output,
    contentType: item.mimeType
  });
  try {
    const result = await prisma.mediaFile.create({
      data: {
        storageProvider: stored.storageProvider,
        bucket: stored.bucket,
        storageKey: stored.storageKey,
        fileName: `edited-${item.fileName}`.slice(0, 255),
        publicUrl: stored.publicUrl,
        mimeType: item.mimeType,
        fileSize: output.byteLength,
        width: metadata.width,
        height: metadata.height,
        category: item.category,
        folderId: item.folderId,
        altTextAr: item.altTextAr,
        altTextEn: item.altTextEn,
        titleAr: item.titleAr,
        titleEn: item.titleEn,
        captionAr: item.captionAr,
        captionEn: item.captionEn,
        descriptionAr: item.descriptionAr,
        descriptionEn: item.descriptionEn,
        metadata: item.metadata ?? undefined,
        uploadedById: actorId,
        createdById: actorId,
        updatedById: actorId
      },
      include: { folder: true }
    });
    await audit.write({
      actorId,
      action: "media.image_copy",
      entityType: "MediaFile",
      entityId: result.id,
      metadata: { sourceMediaId: id }
    });
    return { ...result, fileType: "IMAGE" as const };
  } catch (error) {
    await storage.delete(stored.storageKey).catch(() => undefined);
    throw error;
  }
}

async function applyImageOperation(
  source: Buffer,
  operation: EditMediaImageOperationDto
): Promise<Buffer> {
  const cropValues = [operation.cropX, operation.cropY, operation.cropWidth, operation.cropHeight];
  const hasCrop = cropValues.every((value) => value !== undefined);
  if (!hasCrop && cropValues.some((value) => value !== undefined)) {
    throw new BadRequestException("Complete crop coordinates are required.");
  }
  let pipeline = sharp(source).rotate(operation.rotation);
  if (hasCrop) {
    pipeline = pipeline.extract({
      left: operation.cropX!,
      top: operation.cropY!,
      width: operation.cropWidth!,
      height: operation.cropHeight!
    });
  }
  if (operation.flipHorizontal) pipeline = pipeline.flop();
  if (operation.flipVertical) pipeline = pipeline.flip();
  if (operation.resizeWidth || operation.resizeHeight) {
    pipeline = pipeline.resize({
      width: operation.resizeWidth,
      height: operation.resizeHeight,
      fit: operation.resizeWidth && operation.resizeHeight ? "fill" : "inside",
      withoutEnlargement: false
    });
  }
  return pipeline.toBuffer();
}
