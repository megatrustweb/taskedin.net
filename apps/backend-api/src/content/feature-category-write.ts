import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { type MediaCategory, Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { toPublicMedia } from "../public/public-media.js";
import type { FeatureCategoryDto, UpdateFeatureCategoryDto } from "./dto/content.dto.js";

type Mutation = { data: FeatureCategoryDto } | { id: string; data: UpdateFeatureCategoryDto };
type ImageRow = { id: string; category: MediaCategory; publicUrl: string | null; mimeType: string };
const imageCategories: ReadonlySet<MediaCategory> = new Set(["IMAGE", "OG_IMAGE"]);
const iconCategories: ReadonlySet<MediaCategory> = new Set(["ICON", "IMAGE", "LOGO"]);

// Deletion acquires FOR UPDATE on the same media rows before checking usages.
// Lock all distinct assets in the same order and hold them until the category commits.
async function ensureImages(tx: Prisma.TransactionClient, input: FeatureCategoryDto) {
  const fields = ["imageMediaId", "iconMediaId"] as const;
  const ids = [
    ...new Set(fields.map((key) => input[key]).filter((id): id is string => typeof id === "string"))
  ];
  if (!ids.length) return;
  const files = await tx.$queryRaw<ImageRow[]>(Prisma.sql`
    SELECT id, category::text AS category, "publicUrl", "mimeType", "altTextAr", "altTextEn"
    FROM "MediaFile" WHERE id IN (${Prisma.join(ids)}) AND "deletedAt" IS NULL
    ORDER BY id FOR SHARE`);
  for (const field of fields) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    const file = files.find((row) => row.id === value);
    const allowed = field === "imageMediaId" ? imageCategories : iconCategories;
    if (!file || !allowed.has(file.category) || !toPublicMedia(file)?.mimeType.startsWith("image/"))
      throw new BadRequestException({
        code: "FEATURE_CATEGORY_IMAGE_UNAVAILABLE",
        field,
        message: "Choose an active image from the Media Library."
      });
  }
}

export function writeFeatureCategory(
  prisma: PrismaService,
  audit: AuditService,
  request: Mutation,
  actorId?: string
) {
  return prisma.$transaction(async (tx) => {
    const {
      nameAr,
      nameEn,
      descriptionAr,
      descriptionEn,
      slugAr,
      slugEn,
      ordering,
      imageMediaId,
      iconMediaId,
      iconKey
    } = request.data;
    const data = {
      nameAr,
      nameEn,
      descriptionAr,
      descriptionEn,
      slugAr,
      slugEn,
      ordering,
      imageMediaId,
      iconMediaId,
      iconKey
    };
    await ensureImages(tx, request.data);
    let category;
    if ("id" in request) {
      const { id } = request;
      const changed = await tx.featureCategory.updateMany({
        where: { id, updatedAt: new Date(request.data.updatedAt) },
        data
      });
      category = await tx.featureCategory.findUnique({ where: { id } });
      if (!category) throw new NotFoundException("Feature category not found.");
      if (changed.count !== 1)
        throw new ConflictException({
          code: "FEATURE_CATEGORY_CONFLICT",
          message: "The category changed. Reload the latest version before saving."
        });
    } else {
      category = await tx.featureCategory.create({ data });
    }
    await audit.write(
      {
        actorId,
        entityType: "FeatureCategory",
        entityId: category.id,
        action: "id" in request ? "feature_category.update" : "feature_category.create"
      },
      tx
    );
    return category;
  });
}
