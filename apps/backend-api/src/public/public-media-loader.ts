import type { PrismaService } from "../database/prisma.service.js";
import { mediaSelect, projectPublicMedia } from "./public-media.js";

// Load media separately so cached page settings never keep stale file URLs.
export async function loadPublicMedia(prisma: PrismaService, mediaIds: readonly string[]) {
  if (mediaIds.length === 0) return [];
  const rows = await prisma.mediaFile.findMany({
    where: {
      id: { in: [...mediaIds] },
      deletedAt: null
    },
    select: mediaSelect()
  });
  return projectPublicMedia(mediaIds, rows);
}
