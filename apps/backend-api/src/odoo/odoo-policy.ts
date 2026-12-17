import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  odooRouteSchema,
  odooSettingsInputSchema,
  odooSimulationEnabled,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";

export async function currentPolicy(
  db: Pick<Prisma.TransactionClient, "odooSettings">
): Promise<OdooSettingsView> {
  const row = await db.odooSettings.findUniqueOrThrow({
    where: { id: "odoo" },
    select: { version: true, enabled: true, routes: true, mapping: true }
  });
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
export async function captureDelivery(tx: Prisma.TransactionClient, routeKey: string) {
  if (odooSimulationEnabled(process.env) && odooRouteSchema.safeParse(routeKey).success) {
    const policy = await currentPolicy(tx);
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
