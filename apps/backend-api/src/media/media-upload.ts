import { BadRequestException } from "@nestjs/common";
import type { MediaStorage } from "@taskedin/media";
import type { MediaCategory } from "@taskedin/database/client";
import { randomUUID } from "node:crypto";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { type UploadPolicyService, optimizeUpload } from "../system/upload-policy.js";
import type {
  MediaCategoryValue,
  UploadMediaDto,
  UpdateMediaMetadataDto
} from "./dto/media.dto.js";
import type { MediaFolders } from "./media-folders.js";
import {
  readBoundedMediaUpload,
  readMediaUploadPrefix,
  removeMediaUploadTempFile,
  streamMediaUpload,
  verifyMediaUploadTempFile,
  type UploadedTempMediaFile
} from "./media-upload-temp.js";
import { allowedMediaPolicies, type MediaPolicy } from "./media-formats.js";
import { validateExtraContent, scanNewUpload } from "./media-verification.js";

function optionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed || null;
}

/** Unset fields leave the previous translation intact. Blank strings clear it. */
export function localizedMediaMetadata(dto: UploadMediaDto | UpdateMediaMetadataDto) {
  return {
    altTextAr: optionalText(dto.altTextAr),
    altTextEn: optionalText(dto.altTextEn),
    titleAr: optionalText(dto.titleAr),
    titleEn: optionalText(dto.titleEn),
    captionAr: optionalText(dto.captionAr),
    captionEn: optionalText(dto.captionEn),
    descriptionAr: optionalText(dto.descriptionAr),
    descriptionEn: optionalText(dto.descriptionEn)
  };
}

interface UploadServices {
  prisma: PrismaService;
  audit: AuditService;
  storage: MediaStorage;
  folders: MediaFolders;
  uploadPolicy?: UploadPolicyService;
}

/** Verify the temporary upload before opening the destination stream. */
export async function uploadMedia(
  { prisma, audit, storage, folders, uploadPolicy }: UploadServices,
  file: UploadedTempMediaFile | undefined,
  details: UploadMediaDto,
  actorId?: string
) {
  if (!file) throw new BadRequestException("Upload file is required.");
  try {
    const fileName = file.originalname
      .replaceAll("\\", "/")
      .split("/")
      .at(-1)
      ?.split("")
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint > 31 && codePoint !== 127;
      })
      .join("")
      .trim()
      .slice(0, 255);
    if (!fileName) throw new BadRequestException("Upload file name is required.");
    await verifyMediaUploadTempFile(file);
    const policy = validateMediaSize(file.mimetype, file.size);
    const rules = await uploadPolicy?.check(file.mimetype, file.size);
    await validateContent(file, policy);
    await scanNewUpload(file.path);
    await folders.assertExists(details.folderId);

    const converted = await optimizeUpload(file, rules);
    const mimeType = converted?.mime ?? file.mimetype;
    const uploadStream = converted ? undefined : streamMediaUpload(file.path);
    let stored;
    try {
      stored = await storage.put({
        storageKey: `media/${randomUUID()}${converted?.extension ?? policy.extension}`,
        ...(converted
          ? { bytes: converted.bytes }
          : { stream: uploadStream!, contentLength: file.size }),
        contentType: mimeType
      });
    } finally {
      uploadStream?.destroy();
    }

    let result;
    try {
      result = await prisma.mediaFile.create({
        data: {
          storageProvider: stored.storageProvider,
          bucket: stored.bucket,
          storageKey: stored.storageKey,
          fileName: converted
            ? fileName.replace(/\.[^.]+$/, "").slice(0, 248) + converted.extension
            : fileName,
          publicUrl: stored.publicUrl,
          mimeType,
          fileSize: converted?.bytes.byteLength ?? file.size,
          width: policy.fileType === "IMAGE" ? (converted?.width ?? details.width) : undefined,
          height: policy.fileType === "IMAGE" ? (converted?.height ?? details.height) : undefined,
          category: normalizeCategory(file.mimetype) as MediaCategory,
          folderId: details.folderId,
          ...localizedMediaMetadata(details),
          uploadedById: actorId,
          createdById: actorId,
          updatedById: actorId,
          metadata: {
            fileType: policy.fileType,
            storageNote:
              stored.storageProvider === "S3"
                ? "Stored in S3-compatible object storage."
                : "Stored in the local development media directory."
          }
        }
      });
    } catch (error) {
      await storage.delete(stored.storageKey).catch(() => undefined);
      throw error;
    }
    await audit.write({
      actorId,
      action: "media.upload",
      entityType: "MediaFile",
      entityId: result.id,
      metadata: { fileType: policy.fileType, mimeType }
    });
    return result;
  } finally {
    await removeMediaUploadTempFile(file.path).catch(() => undefined);
  }
}

export function validateMediaSize(mimeType: string, fileSize: number): MediaPolicy {
  const policy = allowedMediaPolicies.get(mimeType);
  if (!policy) throw new BadRequestException("Unsupported media MIME type.");
  if (fileSize < 1) throw new BadRequestException("Media file is empty.");
  if (fileSize > policy.maxBytes) {
    throw new BadRequestException(
      `${policy.fileType.toLowerCase()} file exceeds the ${Math.round(policy.maxBytes / 1024 / 1024)} MB limit.`
    );
  }
  return policy;
}

async function validateContent(file: UploadedTempMediaFile, policy: MediaPolicy): Promise<void> {
  const signature = await readMediaUploadPrefix(file.path, 512);
  validateExtraContent(policy.extension, signature);
  if (
    file.mimetype === "image/png" &&
    !signature.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    throw new BadRequestException("Invalid PNG image signature.");
  }
  if (
    file.mimetype === "image/jpeg" &&
    !signature.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
  ) {
    throw new BadRequestException("Invalid JPEG image signature.");
  }
  if (
    file.mimetype === "image/gif" &&
    !["GIF87a", "GIF89a"].includes(signature.subarray(0, 6).toString("ascii"))
  ) {
    throw new BadRequestException("Invalid GIF image signature.");
  }
  if (
    file.mimetype === "image/webp" &&
    (signature.subarray(0, 4).toString("ascii") !== "RIFF" ||
      signature.subarray(8, 12).toString("ascii") !== "WEBP")
  ) {
    throw new BadRequestException("Invalid WebP image signature.");
  }
  if (file.mimetype === "image/svg+xml") {
    const source = (await readBoundedMediaUpload(file.path, policy.maxBytes)).toString("utf8");
    if (!/<svg[\s>]/i.test(source)) throw new BadRequestException("Invalid SVG image.");
    if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(source)) {
      throw new BadRequestException("SVG contains unsafe active content.");
    }
  }
  if (
    file.mimetype === "application/pdf" &&
    !signature.subarray(0, 5).equals(Buffer.from("%PDF-"))
  ) {
    throw new BadRequestException("Invalid PDF file signature.");
  }
}

function normalizeCategory(mimeType: string): MediaCategoryValue {
  if (mimeType.startsWith("image/")) return "IMAGE";
  if (mimeType.startsWith("video/")) return "VIDEO";
  if (mimeType === "application/pdf") return "PDF";
  return "DOCUMENT";
}
