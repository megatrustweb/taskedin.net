import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  popupCampaignPersistedWriteSchema,
  popupCampaignWriteSchema,
  type PopupCampaignWrite
} from "@taskedin/shared-types-validation";

export const popupDetailInclude = {
  targetPages: { select: { pageId: true }, orderBy: { pageId: "asc" } },
  sharedMedia: {
    select: {
      id: true,
      fileName: true,
      publicUrl: true,
      mimeType: true,
      width: true,
      height: true,
      category: true,
      deletedAt: true
    }
  },
  mediaAr: {
    select: {
      id: true,
      fileName: true,
      publicUrl: true,
      mimeType: true,
      width: true,
      height: true,
      category: true,
      deletedAt: true
    }
  },
  mediaEn: {
    select: {
      id: true,
      fileName: true,
      publicUrl: true,
      mimeType: true,
      width: true,
      height: true,
      category: true,
      deletedAt: true
    }
  }
} satisfies Prisma.PopupCampaignInclude;

export type PopupDetail = Prisma.PopupCampaignGetPayload<{ include: typeof popupDetailInclude }>;

export function parsePopupWrite(input: unknown): PopupCampaignWrite {
  const parsed = popupCampaignWriteSchema.safeParse(input);
  if (!parsed.success) {
    throw new BadRequestException({
      code: "POPUP_VALIDATION_FAILED",
      message: "The popup campaign contains invalid fields.",
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: "INVALID_CAMPAIGN_FIELD",
        message: issue.message
      }))
    });
  }
  return parsed.data;
}

export function popupWriteFromRow(row: PopupDetail): PopupCampaignWrite {
  const parsed = popupCampaignPersistedWriteSchema.safeParse({
    kind: row.kind,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    targetMode: row.targetMode,
    targetPageIds: row.targetPages.map(({ pageId }) => pageId),
    priority: row.priority,
    delayMs: row.delayMs,
    contentAr: row.contentAr,
    contentEn: row.contentEn,
    config: row.config,
    sharedMediaId: row.sharedMediaId,
    mediaIdAr: row.mediaIdAr,
    mediaIdEn: row.mediaIdEn
  });
  if (!parsed.success) {
    throw new BadRequestException({
      code: "POPUP_VALIDATION_FAILED",
      message: "The persisted popup campaign contains invalid fields.",
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: "INVALID_CAMPAIGN_FIELD",
        message: issue.message
      }))
    });
  }
  return parsed.data;
}

export function popupData(input: PopupCampaignWrite) {
  return {
    kind: input.kind,
    nameAr: input.nameAr,
    nameEn: input.nameEn,
    targetMode: input.targetMode,
    priority: input.priority,
    delayMs: input.delayMs,
    contentAr: input.contentAr as Prisma.InputJsonValue,
    contentEn: input.contentEn as Prisma.InputJsonValue,
    config: input.config as Prisma.InputJsonValue,
    sharedMediaId: input.sharedMediaId,
    mediaIdAr: input.mediaIdAr,
    mediaIdEn: input.mediaIdEn
  };
}

export function hasPublicPopupChange(
  current: PopupCampaignWrite,
  next: PopupCampaignWrite
): boolean {
  return (
    stable({
      kind: current.kind,
      targetMode: current.targetMode,
      targetPageIds: [...current.targetPageIds].sort(),
      delayMs: current.delayMs,
      contentAr: current.contentAr,
      contentEn: current.contentEn,
      config: current.config,
      sharedMediaId: current.sharedMediaId,
      mediaIdAr: current.mediaIdAr,
      mediaIdEn: current.mediaIdEn
    }) !==
    stable({
      kind: next.kind,
      targetMode: next.targetMode,
      targetPageIds: [...next.targetPageIds].sort(),
      delayMs: next.delayMs,
      contentAr: next.contentAr,
      contentEn: next.contentEn,
      config: next.config,
      sharedMediaId: next.sharedMediaId,
      mediaIdAr: next.mediaIdAr,
      mediaIdEn: next.mediaIdEn
    })
  );
}

function stable(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, sortKeys(nested)])
    );
  }
  return value;
}
