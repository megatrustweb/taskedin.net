import { describe, expect, it, vi } from "vitest";

import { createPopupsApi } from "./api";

describe("PopupsApi", () => {
  it("maps list, detail, write, lifecycle, and delete calls to the dedicated surface", async () => {
    const transport = {
      get: vi.fn().mockResolvedValue({}),
      post: vi.fn().mockResolvedValue({}),
      put: vi.fn().mockResolvedValue({}),
      patch: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({})
    };
    const api = createPopupsApi(transport);
    const input = { expectedVersion: 7 };

    await api.list("?page=2&pageSize=50");
    await api.get("popup-1");
    await api.create({ nameEn: "Launch" } as never);
    await api.update("popup-1", { nameEn: "Launch", expectedVersion: 7 } as never);
    await api.duplicate("popup-1", { nameAr: "نسخة", nameEn: "Copy", expectedVersion: 7 });
    await api.activate("popup-1", input);
    await api.deactivate("popup-1", input);
    await api.archive("popup-1", input);
    await api.resetDismissal("popup-1", input);
    await api.checkTargetConflicts({
      campaignId: "popup-1",
      targetMode: "SELECTED_PAGES",
      targetPageIds: ["page-1"]
    });
    await api.remove("popup-1", 7);
    await api.types();
    const defaults = { expectedVersion: 0, defaults: { kind: "OFFER" } as never };
    await api.saveDefaults("OFFER", defaults);
    expect(transport.get).toHaveBeenCalledWith("/cms/popups/types");
    expect(transport.put).toHaveBeenCalledWith("/cms/popups/types/OFFER", defaults);

    expect(transport.get).toHaveBeenNthCalledWith(1, "/cms/popups?page=2&pageSize=50");
    expect(transport.get).toHaveBeenNthCalledWith(2, "/cms/popups/popup-1");
    expect(transport.post).toHaveBeenCalledWith("/cms/popups", expect.any(Object));
    expect(transport.patch).toHaveBeenCalledWith(
      "/cms/popups/popup-1",
      expect.objectContaining({ expectedVersion: 7 })
    );
    expect(transport.post).toHaveBeenCalledWith(
      "/cms/popups/popup-1/duplicate",
      expect.objectContaining({ expectedVersion: 7 })
    );
    expect(transport.post).toHaveBeenCalledWith("/cms/popups/popup-1/activate", input);
    expect(transport.post).toHaveBeenCalledWith("/cms/popups/popup-1/deactivate", input);
    expect(transport.post).toHaveBeenCalledWith("/cms/popups/popup-1/archive", input);
    expect(transport.post).toHaveBeenCalledWith("/cms/popups/popup-1/reset-dismissal", input);
    expect(transport.post).toHaveBeenCalledWith("/cms/popups/check-target-conflicts", {
      campaignId: "popup-1",
      targetMode: "SELECTED_PAGES",
      targetPageIds: ["page-1"]
    });
    expect(transport.delete).toHaveBeenCalledWith("/cms/popups/popup-1?expectedVersion=7");
  });
});
