import type { PrismaClient } from "@taskedin/database/client";
import type { OdooSyncService } from "@taskedin/odoo";
import {
  odooMappingSchema,
  odooSimulationEnabled,
  odooSyncJobPayloadSchema
} from "@taskedin/shared-types-validation";
import { deliveryOutcome, unknownOutcome } from "./delivery-policy.js";
import { claimDelivery, finishDelivery } from "./delivery-store.js";

export interface ProcessOdooSyncJobDeps {
  env: NodeJS.ProcessEnv;
  prisma: PrismaClient;
  syncService: Pick<OdooSyncService, "syncServiceRequest">;
}

type Claim = NonNullable<Awaited<ReturnType<typeof claimDelivery>>>;

async function simulate(log: Claim, deps: ProcessOdooSyncJobDeps) {
  const mapping = odooMappingSchema.safeParse(log.mapping);
  if (!mapping.success) {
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

  const { requestType, ...submission } = log.formSubmission;
  try {
    const response = await deps.syncService.syncServiceRequest({
      targetObject: "crm_lead",
      mapping: mapping.data,
      submission: {
        ...submission,
        id: log.formSubmissionId,
        idempotencyKey: log.idempotencyKey,
        requestTypeLabel: requestType?.labelEn || requestType?.labelAr || log.routeKey
      }
    });
    return deliveryOutcome(response, log.attemptCount, deps.env, new Date());
  } catch {
    // A thrown transport error does not prove that creation was rejected.
    return unknownOutcome();
  }
}

const skipped = { status: "SKIPPED" } as const;

export async function processOdooSyncJob(payload: unknown, deps: ProcessOdooSyncJobDeps) {
  if (!odooSimulationEnabled(deps.env)) return skipped;
  const job = odooSyncJobPayloadSchema.safeParse(payload);
  if (!job.success || job.data.targetObject !== "CRM_LEAD") return skipped;

  const log = await claimDelivery(deps.prisma, job.data);
  if (!log) return skipped;
  const outcome = await simulate(log, deps);
  const committed = await finishDelivery(deps.prisma, log, outcome);
  if (!committed) return skipped;
  return { status: outcome.status, needsReview: outcome.needsReview };
}
