import type { Prisma } from "@taskedin/database/client";
import type { SupportedLanguage } from "@taskedin/shared-types-validation";

export const publishedHomeWhere = {
  purpose: "HOME",
  status: "PUBLISHED"
} as const satisfies Prisma.PageWhereInput;

export function publishedSegmentWhere(
  parentId: string | null,
  segment: string,
  language: SupportedLanguage
): Prisma.PageWhereInput {
  return {
    parentId,
    purpose: { not: "NOT_FOUND" },
    status: "PUBLISHED",
    ...(language === "ar" ? { slugAr: segment } : { slugEn: segment })
  };
}
