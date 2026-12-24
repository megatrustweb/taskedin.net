import type { PrismaClient } from "@taskedin/database/client";
import {
  createOdooService,
  odooDeliveryPayload,
  type OdooSyncService,
  type OdooTransport
} from "@taskedin/odoo";
import { connectionStore, odooTransport } from "@taskedin/database/odoo-connection";
import {
  odooSimulationEnabled,
  odooLiveEnabled,
  odooSyncJobPayloadSchema
} from "@taskedin/shared-types-validation";
import { deliveryOutcome, unknownOutcome } from "./delivery-policy.js";
import { claimDelivery, finishDelivery } from "./delivery-store.js";

export interface ProcessOdooSyncJobDeps {
  env: NodeJS.ProcessEnv;
  prisma: PrismaClient;
  syncService?: Pick<OdooSyncService, "syncServiceRequest">;
  transport?: OdooTransport;
}

type Claim = NonNullable<Awaited<ReturnType<typeof claimDelivery>>>;

async function deliver(log: Claim, deps: ProcessOdooSyncJobDeps) {
  const payload = odooDeliveryPayload(log);
  if (!payload) {
    return deliveryOutcome(
      {
        status: "failed",
        targetObject: "crm_lead",
        retryable: false,
        message: "ODOO_INVALID_PAYLOAD"
      },
      log.attemptCount,
      deps.env,
      new Date()
    );
  }

  let service = deps.syncService;
  try {
    if (log.liveBinding) {
      const tokens = connectionStore(deps.prisma, log.liveBinding, deps.env);
      const { config } = await tokens.load(AbortSignal.timeout(3000));
      service = createOdooService({
        trustedOrigin: config.origin,
        database: config.database,
        tokens,
        transport: deps.transport ?? ((request) => odooTransport(config)(request))
      });
    }
  } catch {
    // No lead request has left this worker. Retry safely if credentials become available.
    return deliveryOutcome(
      { status: "failed", targetObject: "crm_lead", retryable: true, message: "ODOO_AUTH_FAILED" },
      log.attemptCount,
      deps.env,
      new Date(),
      log.retry
    );
  }
  try {
    if (!service || Boolean(log.liveBinding) !== odooLiveEnabled(deps.env)) return unknownOutcome();
    const response = await service.syncServiceRequest(payload);
    return deliveryOutcome(response, log.attemptCount, deps.env, new Date(), log.retry);
  } catch {
    // A thrown transport error does not prove that creation was rejected.
    return unknownOutcome();
  }
}

const skipped = { status: "SKIPPED" } as const;

export async function processOdooSyncJob(payload: unknown, deps: ProcessOdooSyncJobDeps) {
  const live = odooLiveEnabled(deps.env);
  if (!odooSimulationEnabled(deps.env) && !live) return skipped;
  const job = odooSyncJobPayloadSchema.safeParse(payload);
  if (!job.success || job.data.targetObject !== "CRM_LEAD") return skipped;

  const log = await claimDelivery(deps.prisma, job.data, live);
  if (!log) return skipped;
  const outcome = await deliver(log, deps);
  const committed = await finishDelivery(deps.prisma, log, outcome);
  if (!committed) return skipped;
  return { status: outcome.status, needsReview: outcome.needsReview };
}
