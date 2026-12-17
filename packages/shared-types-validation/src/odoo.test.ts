import { describe, expect, it } from "vitest";
import { odooSettingsInputSchema, odooSimulationEnabled, odooJobId } from "./odoo.ts";

const settings = {
  enabled: true,
  version: 1,
  routes: ["demo_request"],
  mapping: { phoneField: "mobile", includeCompany: true, includeCity: false, includeCountry: true }
};
describe("local CRM simulation policy", () => {
  it("has a positive, isolated opt-in", () => {
    for (const APP_ENV of ["development", "local", "test"]) {
      expect(odooSimulationEnabled({ APP_ENV, ODOO_SIMULATION_ENABLED: "true" })).toBe(true);
    }
    expect(odooSimulationEnabled({ APP_ENV: "test" })).toBe(false);
    for (const override of [
      { APP_ENV: "staging" },
      { APP_ENV: "production" },
      { APP_ENV: "" },
      { NODE_ENV: "production" },
      { ODOO_SYNC_ENABLED: "true" }
    ]) {
      expect(
        odooSimulationEnabled({ APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true", ...override })
      ).toBe(false);
    }
  });
  it("keeps job IDs stable only for the same delivery version", () => {
    expect(odooJobId("same", 1)).not.toBe(odooJobId("same", 2));
    expect(odooJobId("same", 1)).not.toContain(":");
  });
  it("allows server-defined fields only", () => {
    expect(odooSettingsInputSchema.safeParse(settings).success).toBe(true);
    expect(
      odooSettingsInputSchema.safeParse({ ...settings, enabled: false, routes: [] }).success
    ).toBe(true);
    for (const patch of [
      { routes: [] },
      { version: 0 },
      { mode: "LIVE" },
      { password: "example" },
      { url: "invalid" },
      { routes: ["technical_support"] },
      { routes: ["demo_request", "demo_request"] },
      { mapping: { ...settings.mapping, extra: true } },
      { mapping: { ...settings.mapping, phoneField: "email" } }
    ]) {
      expect(odooSettingsInputSchema.safeParse({ ...settings, ...patch }).success).toBe(false);
    }
  });
});
