import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OdooQueueService } from "./odoo-queue.service.js";

const payload = {
  formSubmissionId: "11111111-1111-4111-8111-111111111111",
  idempotencyKey: "idem_12345678",
  syncLogId: "22222222-2222-4222-8222-222222222222",
  targetObject: "CRM_LEAD" as const,
  version: 1
};

describe("OdooQueueService", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("ODOO_SIMULATION_ENABLED", "true");
    vi.stubEnv("ODOO_SYNC_ENABLED", "false");
    vi.stubEnv("REDIS_URL", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("keeps submissions pending without disclosing storage configuration", async () => {
    await expect(new OdooQueueService().enqueueSyncJob(payload)).resolves.toEqual({
      queued: false
    });
  });
  it("bounds failure with an unavailable queue and never returns driver details", async () => {
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1");
    await expect(new OdooQueueService().enqueueSyncJob(payload)).resolves.toEqual({
      queued: false
    });
  });
  it("does not accept a live fallback or helpdesk job", async () => {
    await expect(
      new OdooQueueService().enqueueSyncJob({ ...payload, targetObject: "HELPDESK_TICKET" })
    ).resolves.toEqual({ queued: false });
    vi.stubEnv("ODOO_SYNC_ENABLED", "true");
    await expect(new OdooQueueService().enqueueSyncJob(payload)).resolves.toEqual({
      queued: false
    });
  });
});
