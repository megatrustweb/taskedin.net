import { afterEach, describe, expect, it, vi } from "vitest";
import type { OdooSettingsView } from "@taskedin/shared-types-validation";
import { AdminApiClient } from "../../lib/api-client";
import { localizeAdminError } from "../../i18n/admin-errors";
import { createAdminTranslator } from "../../i18n/translator";
import {
  auditActionLabel,
  auditEntityLabel
} from "../../features/administration/audit/audit-labels";
import { odooStatusDomainLabel } from "./workflow-status";

const settings: OdooSettingsView = {
  version: 7,
  mode: "SIMULATION",
  enabled: true,
  routes: ["sales_inquiry"],
  mapping: { phoneField: "phone", includeCity: true, includeCompany: false, includeCountry: true }
};

function fakeApi() {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    Response.json({ queued: false })
  );
  vi.stubGlobal("fetch", fetch);
  return { fetch, api: new AdminApiClient("/api/v1").odoo };
}

afterEach(() => vi.unstubAllGlobals());

describe("Odoo managers", () => {
  it("applies pagination and the failed queue filter on the server", async () => {
    const { api, fetch } = fakeApi();
    await api.logs(2, 20, "FAILED");
    await api.logs(1, 1);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/odoo/sync-logs?page=2&pageSize=20&status=FAILED",
      "/api/v1/odoo/sync-logs?page=1&pageSize=1"
    ]);
    expect(odooStatusDomainLabel("RETRYING")).toBe("odooSyncStatus.RETRYING");
    expect(odooStatusDomainLabel("UNKNOWN")).toBeNull();
  });

  it("saves only versioned, editable settings and refuses invalid paths", async () => {
    const { api, fetch } = fakeApi();
    await api.settings();
    await api.save({ ...settings });
    const request = fetch.mock.calls[1]!;
    expect(request[0]).toBe("/api/v1/odoo/settings");
    expect(request[1].method).toBe("PATCH");
    expect(JSON.parse(String(request[1].body))).toEqual({
      version: 7,
      enabled: true,
      routes: settings.routes,
      mapping: settings.mapping
    });
    expect(() => api.save({ ...settings, routes: [] })).toThrow();
    expect(() => api.save({ ...settings, routes: ["technical_support" as never] })).toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("sends no client data on simulation, versions retries and preserves rejection from the queue", async () => {
    const { api, fetch } = fakeApi();
    await api.simulate();
    await expect(api.retry({ id: "log-1", version: 8 })).resolves.toEqual({ queued: false });
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/v1/odoo/simulate");
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: "POST", body: undefined });
    expect(fetch.mock.calls[1]?.[0]).toBe("/api/v1/odoo/sync-logs/log-1/retry");
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({ method: "POST", body: '{"version":8}' });
  });

  it.each(["en", "ar"] as const)(
    "localizes audit activity and uses safe failures in %s",
    (locale) => {
      const i18n = createAdminTranslator(locale);
      for (const action of [
        "settings_updated",
        "simulation_requested",
        "simulation_outcome",
        "retry_requested"
      ]) {
        expect(auditActionLabel(`odoo.${action}`, i18n).known).toBe(true);
      }
      expect(auditEntityLabel("OdooSettings", i18n).known).toBe(true);
      expect(
        localizeAdminError(
          { status: 409, body: { code: "ODOO_VERSION_CONFLICT" } },
          i18n,
          "odoo.errors.save"
        )
      ).toBe(i18n.t("odoo.errors.stale"));
      expect(
        localizeAdminError({ status: 500, message: "untrusted" }, i18n, "odoo.errors.retry")
      ).toBe(i18n.t("odoo.errors.retry"));
    }
  );
});
