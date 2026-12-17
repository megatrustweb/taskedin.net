import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { isDeepStrictEqual } from "node:util";

export async function assertFooterReferences(
  tx: Prisma.TransactionClient,
  input: unknown,
  previous?: unknown
) {
  if (previous !== undefined && isDeepStrictEqual(input, previous)) return;
  const visited = new Set<string>();
  const inspect = async (value: unknown, parentKey = ""): Promise<void> => {
    if (Array.isArray(value)) {
      for (const row of value) await inspect(row, parentKey);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, reference] of Object.entries(value)) {
      if (
        typeof reference === "string" &&
        ["navigationItemId", "externalLinkKey", "iconMediaId", "mediaId"].includes(key)
      ) {
        const identity = `${parentKey}:${key}:${reference}`;
        if (visited.has(identity)) continue;
        visited.add(identity);
        if (
          key === "navigationItemId" &&
          !(await tx.navigationItem.findUnique({ where: { id: reference } }))
        )
          throw new BadRequestException("Footer navigation destination not found.");
        if (
          key === "externalLinkKey" &&
          !(await tx.externalLink.findUnique({ where: { key: reference } }))
        )
          throw new BadRequestException("Footer managed link not found.");
        if (key === "mediaId" || key === "iconMediaId") {
          const media = await tx.mediaFile.findUnique({ where: { id: reference } });
          if (
            !media ||
            media.deletedAt ||
            (parentKey === "companyProfile"
              ? media.mimeType !== "application/pdf"
              : !media.mimeType.startsWith("image/"))
          ) {
            throw new BadRequestException(
              "Choose an available footer image or company profile PDF."
            );
          }
        }
      } else await inspect(reference, key);
    }
  };
  await inspect(input);
}
