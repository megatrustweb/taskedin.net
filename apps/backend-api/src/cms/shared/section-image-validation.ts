import type { PrismaService } from "../../database/prisma.service.js";
import { toPublicMedia } from "../../public/public-media.js";
import { safeSectionValidationException } from "./section-validation-error.js";

export async function validateSectionImages(
  prisma: PrismaService,
  refs: readonly { id: string; path: string }[]
) {
  if (!refs.length) return;
  const rows = await prisma.mediaFile.findMany({
    where: { id: { in: [...new Set(refs.map(({ id }) => id))] }, deletedAt: null },
    select: { id: true, publicUrl: true, mimeType: true, altTextAr: true, altTextEn: true }
  });
  const valid = new Set(
    rows.filter((row) => toPublicMedia(row)?.mimeType.startsWith("image/")).map(({ id }) => id)
  );
  const issues = refs
    .filter(({ id }) => !valid.has(id))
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
