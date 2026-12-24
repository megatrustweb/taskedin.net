import type {
  OdooLogPage,
  OdooLogView,
  OdooSettingsInput,
  OdooSettingsView
} from "@taskedin/shared-types-validation";
import type { AdminApiClient } from "../../lib/api-client";
import type { Proof } from "../system/access/shared";
import { odooSettingsInputSchema } from "@taskedin/shared-types-validation";

export type LogStatus = keyof OdooLogPage["counts"];
export type Campaign = { id: string; name: string };

function identity({ password, code }: Proof) {
  return { password, ...(code && { code }) };
}

export function settingsInput({
  version,
  enabled,
  routes,
  popupCampaignIds,
  dedupeMinutes,
  repeatHours,
  maxAttempts,
  backoffMs,
  mapping
}: OdooSettingsInput): OdooSettingsInput {
  const { phoneField, includeCity, includeCompany, includeCountry } = mapping;
  return {
    version,
    enabled,
    routes,
    ...(popupCampaignIds !== undefined && { popupCampaignIds }),
    ...(dedupeMinutes !== undefined && { dedupeMinutes }),
    ...(repeatHours !== undefined && { repeatHours }),
    ...(maxAttempts !== undefined && { maxAttempts }),
    ...(backoffMs !== undefined && { backoffMs }),
    mapping: { phoneField, includeCity, includeCompany, includeCountry }
  };
}

export function createOdooApi(transport: Pick<AdminApiClient, "get" | "post" | "patch">) {
  return {
    settings: () => transport.get<OdooSettingsView>("/odoo/settings"),
    campaigns: () => transport.get<{ items: Campaign[] }>("/odoo/campaigns"),
    save: (input: OdooSettingsInput, proof?: Proof) => {
      const settings = odooSettingsInputSchema.parse(settingsInput(input));
      return transport.patch<OdooSettingsView>("/odoo/settings", {
        ...settings,
        ...(proof && { proof: identity(proof) })
      });
    },
    simulate: () => transport.post<{ queued: boolean; logId: string }>("/odoo/simulate"),
    trial: (version: number, requestId: string, proof: Proof) =>
      transport.post<OdooLogView>("/odoo/connection/trial", {
        version,
        requestId,
        proof: identity(proof)
      }),
    verify: ({ id, version }: Pick<OdooLogView, "id" | "version">, proof: Proof) =>
      transport.post<OdooLogView>(`/odoo/sync-logs/${encodeURIComponent(id)}/verify`, {
        version,
        proof: identity(proof)
      }),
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
