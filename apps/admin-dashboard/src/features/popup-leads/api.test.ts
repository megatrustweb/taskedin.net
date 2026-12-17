import { describe, expect, it, vi } from "vitest";

import { createPopupLeadsApi } from "./api";

describe("PopupLeadsApi", () => {
  it("keeps searches in the POST body and encodes detail identifiers", async () => {
    const transport = {
      get: vi.fn().mockResolvedValue({}),
      post: vi.fn().mockResolvedValue({}),
      patch: vi.fn().mockResolvedValue({})
    };
    const api = createPopupLeadsApi(transport);
    const search = {
      q: "Ada Lovelace",
      status: "NEW" as const,
      popupCampaignId: "campaign-1",
      page: 2,
      pageSize: 50 as const,
      sort: "createdAt" as const,
      direction: "desc" as const
    };

    await api.search(search);
    await api.get("lead/with space");
    await api.updateStatus("lead/with space", { status: "IN_PROGRESS", expectedVersion: 3 });

    expect(transport.post).toHaveBeenCalledWith("/forms/popup-leads/search", search);
    expect(transport.get).toHaveBeenCalledWith("/forms/popup-leads/lead%2Fwith%20space");
    expect(transport.patch).toHaveBeenCalledWith("/forms/popup-leads/lead%2Fwith%20space/status", {
      status: "IN_PROGRESS",
      expectedVersion: 3
    });
  });
});
