import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureDelivery, currentPolicy } from "./odoo-policy.js";

const campaign = "11111111-1111-4111-8111-111111111111";
const policy = {
  enabled: false,
  version: 2,
  routes: ["popup_lead", "demo_request"],
  mapping: { phoneField: "phone", includeCity: false, includeCompany: true, includeCountry: true },
  dedupeMinutes: 4,
  repeatHours: 10,
  popupCampaignIds: [campaign],
  maxAttempts: 5,
  backoffMs: 400
};
function transaction(active: boolean, rotating: boolean) {
  return {
    odooSettings: { findUniqueOrThrow: vi.fn().mockResolvedValue(policy) },
    integrationProfile: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ active, rotating, binding: "test-profile" })
    }
  } as never;
}

describe("Odoo intake policy", () => {
  beforeEach(() => {
    vi.stubEnv("ODOO_SYNC_ENABLED", "true");
    vi.stubEnv("ODOO_SIMULATION_ENABLED", "false");
    vi.stubEnv("ODOO_ADMIN_HOSTS_ENABLED", "true");
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", "a".repeat(64));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  it("allows verification while paused but blocks new deliveries", async () => {
    const tx = transaction(false, false);
    await expect(currentPolicy(tx)).resolves.toMatchObject({
      ...policy,
      mode: "LIVE",
      liveActive: false,
      checkBinding: "test-profile",
      liveBinding: undefined
    });
    await expect(captureDelivery(tx, "demo_request")).resolves.toEqual({
      simulation: false,
      targetObject: "CRM_LEAD"
    });
  });
  it("preserves active intake during routine token rotation while suspending verification", async () => {
    const tx = transaction(true, true);
    await expect(currentPolicy(tx)).resolves.toMatchObject({
      liveActive: true,
      checkBinding: undefined,
      liveBinding: "test-profile"
    });
    await expect(captureDelivery(tx, "demo_request")).resolves.toMatchObject({
      routeKey: "demo_request",
      liveBinding: "test-profile",
      retryAt: expect.any(Date)
    });
    await expect(captureDelivery(tx, "popup_lead", campaign)).resolves.toMatchObject({
      routeKey: "popup_lead",
      liveBinding: "test-profile",
      retryAt: expect.any(Date)
    });
    await expect(currentPolicy(transaction(false, true))).resolves.toMatchObject({
      liveActive: false,
      liveBinding: undefined,
      checkBinding: undefined
    });
  });
  it("requires server-resolved campaign context on the popup route", async () => {
    const tx = transaction(true, false);
    await expect(captureDelivery(tx, "popup_lead", campaign)).resolves.toMatchObject({
      simulation: false,
      routeKey: "popup_lead",
      liveBinding: "test-profile"
    });
    for (const id of [undefined, "another-campaign"]) {
      await expect(captureDelivery(tx, "popup_lead", id)).resolves.toEqual({
        simulation: false,
        targetObject: "CRM_LEAD"
      });
    }
  });
});
