import type {
  OdooLogPage,
  OdooLogView,
  OdooSettingsInput,
  OdooSettingsView
} from "@taskedin/shared-types-validation";
import type { AdminApiClient } from "../../lib/api-client";
import { odooSettingsInputSchema } from "@taskedin/shared-types-validation";

export type LogStatus = keyof OdooLogPage["counts"];

export function settingsInput({
  version,
  enabled,
  routes,
  mapping
}: OdooSettingsInput): OdooSettingsInput {
  const { phoneField, includeCity, includeCompany, includeCountry } = mapping;
  return {
    version,
    enabled,
    routes,
    mapping: { phoneField, includeCity, includeCompany, includeCountry }
  };
}

export function createOdooApi(transport: Pick<AdminApiClient, "get" | "post" | "patch">) {
  return {
    settings: () => transport.get<OdooSettingsView>("/odoo/settings"),
    save: (input: OdooSettingsInput) =>
      transport.patch<OdooSettingsView>(
        "/odoo/settings",
        odooSettingsInputSchema.parse(settingsInput(input))
      ),
    simulate: () => transport.post<{ queued: boolean; logId: string }>("/odoo/simulate"),
    logs(page: number, pageSize: number, status?: LogStatus) {
      const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (status) query.set("status", status);
      return transport.get<OdooLogPage>(`/odoo/sync-logs?${query}`);
    },
    retry: ({ id, version }: Pick<OdooLogView, "id" | "version">) =>
      transport.post<{ queued: boolean }>(`/odoo/sync-logs/${encodeURIComponent(id)}/retry`, {
        version
      })
  };
}
