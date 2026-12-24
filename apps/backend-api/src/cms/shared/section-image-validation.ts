import type { PrismaService } from "../../database/prisma.service.js";
import { toPublicMedia } from "../../public/public-media.js";
import { safeSectionValidationException } from "./section-validation-error.js";

export type SectionMediaReference = { id: string; path: string; allowVideo?: boolean };

export async function validateSectionImages(
  prisma: Pick<PrismaService, "mediaFile">,
  refs: readonly SectionMediaReference[]
) {
  if (!refs.length) return;
  const rows = await prisma.mediaFile.findMany({
    where: { id: { in: [...new Set(refs.map(({ id }) => id))] }, deletedAt: null },
    select: { id: true, publicUrl: true, mimeType: true, altTextAr: true, altTextEn: true }
  });
  const valid = new Map(rows.map((row) => [row.id, toPublicMedia(row)?.mimeType]));
  const issues = refs
    .filter(({ id, allowVideo }) => {
      const mime = valid.get(id);
      return !mime?.startsWith("image/") && !(allowVideo && mime?.startsWith("video/"));
    })
    .map(({ path }) => ({ code: "INVALID_ID", path }));
  if (issues.length) {
    throw safeSectionValidationException(
      issues.every(({ path }) => path.startsWith("config."))
        ? "SECTION_CONFIG_VALIDATION_FAILED"
        : "SECTION_CONTENT_VALIDATION_FAILED",
      issues
    );
  }
}
