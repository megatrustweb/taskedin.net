import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  odooRouteSchema,
  odooLiveEnabled,
  odooSettingsInputSchema,
  odooSimulationEnabled,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";

export async function currentPolicy(
  db: Pick<Prisma.TransactionClient, "odooSettings" | "integrationProfile">
): Promise<OdooSettingsView & { liveBinding?: string; checkBinding?: string }> {
  const row = await db.odooSettings.findUniqueOrThrow({
    where: { id: "odoo" },
    select: {
      version: true,
      enabled: true,
      routes: true,
      mapping: true,
      dedupeMinutes: true,
      repeatHours: true,
      popupCampaignIds: true,
      maxAttempts: true,
      backoffMs: true
    }
  });
  if (odooLiveEnabled(process.env)) {
    const profile = await db.integrationProfile.findUniqueOrThrow({
      where: { id: "odoo" },
      select: { active: true, binding: true, rotating: true }
    });
    // Refresh pauses worker claims and readback. Preserve intake for the active binding.
    const binding = profile.binding || undefined;
    const active = profile.active && !!binding;
    return {
      ...odooSettingsInputSchema.parse(row),
      mode: "LIVE",
      liveActive: active,
      liveBinding: active ? binding : undefined,
      checkBinding: profile.rotating ? undefined : binding
    };
  }
  return {
    ...odooSettingsInputSchema.parse(row),
    mode: odooSimulationEnabled(process.env) ? "SIMULATION" : "DISABLED"
  };
}

export function allowsSimulation(policy: OdooSettingsView, key: string | null) {
  const route = odooRouteSchema.safeParse(key);
  return (
    policy.mode === "SIMULATION" &&
    policy.enabled &&
    route.success &&
    policy.routes.includes(route.data)
  );
}

export function unavailable() {
  return new ConflictException({
    code: "ODOO_SIMULATION_DISABLED",
    message: "Simulation is unavailable."
  });
}

// Only an explicit decision made inside the submission transaction can schedule this request.
export async function captureDelivery(
  tx: Prisma.TransactionClient,
  routeKey: string,
  popupCampaignId?: string
) {
  if (
    (odooSimulationEnabled(process.env) || odooLiveEnabled(process.env)) &&
    odooRouteSchema.safeParse(routeKey).success
  ) {
    const policy = await currentPolicy(tx);
    if (
      routeKey === "popup_lead" &&
      (!popupCampaignId ||
        (policy.popupCampaignIds?.length && !policy.popupCampaignIds.includes(popupCampaignId)))
    ) {
      return { simulation: false, targetObject: "CRM_LEAD" as const };
    }
    if (policy.liveActive && policy.liveBinding && policy.routes.some((k) => k === routeKey)) {
      return {
        simulation: false,
        liveBinding: policy.liveBinding,
        routeKey,
        mapping: policy.mapping,
        retryAt: new Date(),
        targetObject: "CRM_LEAD" as const
      };
    }
    if (allowsSimulation(policy, routeKey)) {
      return {
        simulation: true,
        routeKey,
        mapping: policy.mapping,
        retryAt: new Date(),
        targetObject: "CRM_LEAD" as const
      };
    }
  }
  return { simulation: false, targetObject: "CRM_LEAD" as const };
}
