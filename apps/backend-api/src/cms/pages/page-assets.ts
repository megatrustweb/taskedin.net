import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { defaultPageArtworkFileName } from "@taskedin/shared-types-validation";
import { pageMetadata } from "./page-persistence.js";
import type { PageMetadataDto } from "./dto/pages.dto.js";

const artworkFilter = {
  deletedAt: null,
  category: { in: ["IMAGE", "LOGO", "OG_IMAGE"] },
  mimeType: { startsWith: "image/" }
} satisfies Prisma.MediaFileWhereInput;

// Editors without media access and non-UI clients get the same defaults at creation.
export async function newPageMetadata(tx: Prisma.TransactionClient, dto: PageMetadataDto) {
  await validatePageArtwork(tx, dto);
  const metadata = pageMetadata(dto);
  if (dto.seo?.imageMediaId && dto.openGraph?.imageMediaId) return metadata;
  const logo = await tx.mediaFile.findFirst({
    where: {
      ...artworkFilter,
      OR: [
        { fileName: defaultPageArtworkFileName },
        { storageKey: { endsWith: "/" + defaultPageArtworkFileName } }
      ]
    },
    orderBy: { createdAt: "asc" },
    select: { id: true }
  });
  if (!logo) return metadata;
  return {
    ...metadata,
    seoJson: { imageMediaId: logo.id, ...metadata.seoJson },
    ogJson: { imageMediaId: logo.id, ...metadata.ogJson }
  };
}

export async function validatePageArtwork(tx: Prisma.TransactionClient, dto: PageMetadataDto) {
  const ids = [dto.seo?.imageMediaId, dto.openGraph?.imageMediaId].filter(
    (id): id is string => !!id
  );
  if (!ids.length) return;
  const images = await tx.mediaFile.findMany({
    where: {
      id: { in: ids },
      ...artworkFilter
    },
    select: { id: true }
  });
  const known = new Set(images.map((row) => row.id));
  if (ids.every((id) => known.has(id))) return;
  const message = "Select an available image from the media library.";
  throw new BadRequestException({
    code: "PAGE_IMAGE_INVALID",
    message,
    fields: {
      ...(dto.seo?.imageMediaId && !known.has(dto.seo.imageMediaId)
        ? { "seo.imageMediaId": message }
        : {}),
      ...(dto.openGraph?.imageMediaId && !known.has(dto.openGraph.imageMediaId)
        ? { "openGraph.imageMediaId": message }
        : {})
    }
  });
}
