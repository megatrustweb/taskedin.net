import { describe, expect, it, vi } from "vitest";

import { createAuditApi } from "./api";

const event = {
  id: "33333333-3333-4333-8333-333333333333",
  action: "role.update",
  entityType: "Role",
  entityId: "11111111-1111-4111-8111-111111111111",
  actor: { id: "44444444-4444-4444-8444-444444444444", displayName: "Admin User" },
  createdAt: "2026-10-01T00:00:00.000Z"
} as const;

describe("Audit API", () => {
  it("parses paginated summaries and fetches a safe detail projection", async () => {
    const transport = {
      get: vi
        .fn()
        .mockResolvedValueOnce({ items: [event], page: 2, pageSize: 20, total: 25, totalPages: 2 })
        .mockResolvedValueOnce({ ...event, metadata: { changedFields: ["permissions"] } })
    };
    const api = createAuditApi(transport);

    await expect(api.listAudit({ action: "role", page: 2, pageSize: 20 })).resolves.toMatchObject({
      items: [{ actor: { displayName: "Admin User" } }],
      totalPages: 2
    });
    await expect(api.getAuditEvent(event.id)).resolves.toMatchObject({
      metadata: { changedFields: ["permissions"] }
    });
    expect(transport.get).toHaveBeenNthCalledWith(1, "/audit-logs?action=role&page=2&pageSize=20");
    expect(transport.get).toHaveBeenNthCalledWith(2, `/audit-logs/${event.id}`);
  });
});
