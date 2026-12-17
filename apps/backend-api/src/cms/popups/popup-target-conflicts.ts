import type { Prisma } from "@taskedin/database/client";
import type { PopupTargetMode } from "@taskedin/shared-types-validation";

export interface PopupTargetScope {
  campaignId?: string;
  targetMode: PopupTargetMode;
  targetPageIds: string[];
}

export interface PopupTargetConflict {
  campaignId: string;
  nameAr: string;
  nameEn: string;
  overlappingPageIds?: string[];
}

type PopupConflictClient = Pick<Prisma.TransactionClient, "popupCampaign">;

export async function findPopupTargetConflicts(
  client: PopupConflictClient,
  input: PopupTargetScope
): Promise<PopupTargetConflict[]> {
  const targetPageIds = [...new Set(input.targetPageIds)].sort();
  const targetPageIdSet = new Set(targetPageIds);
  const selectedScope = input.targetMode === "SELECTED_PAGES";
  const rows = await client.popupCampaign.findMany({
    where: {
      id: input.campaignId ? { not: input.campaignId } : undefined,
      status: "ACTIVE",
      ...(selectedScope
        ? {
            OR: [
              { targetMode: "ALL_PAGES" },
              { targetPages: { some: { pageId: { in: targetPageIds } } } }
            ]
          }
        : {})
    },
    select: {
      id: true,
      nameAr: true,
      nameEn: true,
      targetMode: true,
      targetPages: {
        where: { pageId: { in: targetPageIds } },
        select: { pageId: true },
        orderBy: { pageId: "asc" }
      }
    },
    orderBy: { id: "asc" }
  });

  return rows.map((row) => {
    const base = { campaignId: row.id, nameAr: row.nameAr, nameEn: row.nameEn };
    if (!selectedScope || row.targetMode === "ALL_PAGES") return base;
    return {
      ...base,
      overlappingPageIds: [
        ...new Set(
          row.targetPages
            .map(({ pageId }) => pageId)
            .filter((pageId) => targetPageIdSet.has(pageId))
        )
      ].sort()
    };
  });
}
