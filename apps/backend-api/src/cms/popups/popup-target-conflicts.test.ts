import type { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";

import { findPopupTargetConflicts } from "./popup-target-conflicts.js";

const currentId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";
const pageOne = "33333333-3333-4333-8333-333333333333";
const pageTwo = "44444444-4444-4444-8444-444444444444";

function client(rows: unknown[]) {
  return {
    popupCampaign: {
      findMany: vi.fn().mockResolvedValue(rows)
    }
  } as unknown as Pick<Prisma.TransactionClient, "popupCampaign">;
}

describe("popup target conflicts", () => {
  it("keeps disjoint selected scopes compatible and excludes the current campaign", async () => {
    const database = client([]);

    await expect(
      findPopupTargetConflicts(database, {
        campaignId: currentId,
        targetMode: "SELECTED_PAGES",
        targetPageIds: [pageOne]
      })
    ).resolves.toEqual([]);

    expect(database.popupCampaign.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { not: currentId }, status: "ACTIVE" }),
        orderBy: { id: "asc" }
      })
    );
  });

  it("returns only safe deterministic overlap IDs for selected scopes", async () => {
    const database = client([
      {
        id: otherId,
        nameAr: "حملة أخرى",
        nameEn: "Other campaign",
        targetMode: "SELECTED_PAGES",
        targetPages: [{ pageId: pageTwo }, { pageId: "not-requested" }, { pageId: pageOne }]
      }
    ]);

    await expect(
      findPopupTargetConflicts(database, {
        targetMode: "SELECTED_PAGES",
        targetPageIds: [pageTwo, pageOne]
      })
    ).resolves.toEqual([
      {
        campaignId: otherId,
        nameAr: "حملة أخرى",
        nameEn: "Other campaign",
        overlappingPageIds: [pageOne, pageTwo]
      }
    ]);
  });

  it.each([
    ["SELECTED_PAGES", "ALL_PAGES"],
    ["ALL_PAGES", "SELECTED_PAGES"],
    ["ALL_PAGES", "ALL_PAGES"]
  ] as const)("treats %s against %s as an all-Pages collision", async (targetMode, activeMode) => {
    const database = client([
      {
        id: otherId,
        nameAr: "شاملة",
        nameEn: "Global",
        targetMode: activeMode,
        targetPages: activeMode === "SELECTED_PAGES" ? [{ pageId: pageOne }] : []
      }
    ]);

    const conflicts = await findPopupTargetConflicts(database, {
      targetMode,
      targetPageIds: targetMode === "SELECTED_PAGES" ? [pageOne] : []
    });

    expect(conflicts).toEqual([{ campaignId: otherId, nameAr: "شاملة", nameEn: "Global" }]);
    expect(conflicts[0]).not.toHaveProperty("overlappingPageIds");
  });
});
