import { ConflictException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";

export function featureCategoryImageUsages(
  db: Pick<Prisma.TransactionClient, "featureCategory">,
  ids: string[]
) {
  return db.featureCategory.findMany({
    where: { OR: [{ imageMediaId: { in: ids } }, { iconMediaId: { in: ids } }] },
    select: { id: true, nameAr: true, nameEn: true, imageMediaId: true, iconMediaId: true },
    orderBy: [{ ordering: "asc" }, { id: "asc" }]
  });
}

export async function assertUnusedLinkedImages(
  db: Pick<Prisma.TransactionClient, "pricingModule" | "featureCategory">,
  ids: string[]
) {
  if (!ids.length) return;
  const modules = await db.pricingModule.findMany({
    where: { iconMediaId: { in: ids } },
    select: { id: true, nameAr: true, nameEn: true, iconMediaId: true },
    orderBy: { ordering: "asc" }
  });
  if (modules.length) {
    throw new ConflictException({
      code: "PRICING_IMAGE_IN_USE",
      message: "Remove or replace the image in the linked pricing modules first.",
      modules
    });
  }
  const categories = await featureCategoryImageUsages(db, ids);
  if (categories.length)
    throw new ConflictException({
      code: "FEATURE_CATEGORY_IMAGE_IN_USE",
      message: "Remove or replace the image or icon in the linked Feature Categories first.",
      categories
    });
}

// Module and category writers hold a shared lock while binding an image. Check dependencies
// after acquiring the exclusive lock, then hide the file before touching storage.
export function withRemovableFiles<T>(
  db: PrismaService,
  ids: string[],
  softDelete: (tx: Prisma.TransactionClient) => Promise<T>
) {
  return db.$transaction(
    async (tx) => {
      if (ids.length) {
        await tx.$queryRaw(
          Prisma.sql`SELECT "id" FROM "MediaFile" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`
        );
        await assertUnusedLinkedImages(tx, ids);
      }
      return softDelete(tx);
    },
    { isolationLevel: "ReadCommitted" }
  );
}
