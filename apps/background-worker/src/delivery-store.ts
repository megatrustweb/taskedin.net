import type { Prisma, PrismaClient } from "@taskedin/database/client";
import {
  odooRoutesSchema,
  type OdooRoute,
  type OdooSyncJobPayload
} from "@taskedin/shared-types-validation";
import type { DeliveryOutcome } from "./delivery-policy.js";

const leaseMs = 60_000;
const simulationScope = {
  simulation: true,
  targetObject: "CRM_LEAD",
  externalRecordId: null,
  needsReview: false
} satisfies Prisma.OdooSyncLogWhereInput;

type DeliveryStore = Pick<Prisma.TransactionClient, "odooSettings" | "odooSyncLog">;

export async function enabledRoutes(db: DeliveryStore) {
  const policy = await db.odooSettings.findUnique({
    where: { id: "odoo" },
    select: { enabled: true, routes: true }
  });
  const routes = odooRoutesSchema.safeParse(policy?.routes);
  return policy?.enabled && routes.success ? routes.data : [];
}

export function dueLogs(routes: OdooRoute[], now: Date) {
  return {
    ...simulationScope,
    routeKey: { in: routes },
    status: { in: ["PENDING", "RETRYING"] },
    retryAt: { lte: now },
    leaseUntil: null
  } satisfies Prisma.OdooSyncLogWhereInput;
}

export function expiredLeases(now: Date) {
  return {
    ...simulationScope,
    status: "RETRYING",
    leaseUntil: { lte: now }
  } satisfies Prisma.OdooSyncLogWhereInput;
}

// Only the matching queued version can claim this request. No adapter I/O runs
// inside the transaction, and a duplicate cannot read the customer's payload.
export function claimDelivery(prisma: PrismaClient, job: OdooSyncJobPayload) {
  return prisma.$transaction(async (tx) => {
    const routes = await enabledRoutes(tx);
    if (!routes.length) return null;
    const now = new Date();
    const claim = await tx.odooSyncLog.updateMany({
      where: {
        ...dueLogs(routes, now),
        id: job.syncLogId,
        version: job.version,
        idempotencyKey: job.idempotencyKey,
        formSubmissionId: job.formSubmissionId,
        formSubmission: { idempotencyKey: job.idempotencyKey }
      },
      data: {
        version: { increment: 1 },
        status: "RETRYING",
        attemptCount: { increment: 1 },
        leaseUntil: new Date(now.getTime() + leaseMs),
        retryAt: null
      }
    });
    if (claim.count !== 1) return null;
    await tx.formSubmission.update({
      where: { id: job.formSubmissionId },
      data: { odooSyncStatus: "RETRYING" }
    });
    return tx.odooSyncLog.findUniqueOrThrow({
      where: { id: job.syncLogId },
      select: {
        id: true,
        version: true,
        attemptCount: true,
        formSubmissionId: true,
        idempotencyKey: true,
        routeKey: true,
        mapping: true,
        formSubmission: {
          select: {
            fullName: true,
            companyName: true,
            email: true,
            phone: true,
            country: true,
            city: true,
            message: true,
            requestType: { select: { labelEn: true, labelAr: true } }
          }
        }
      }
    });
  });
}

type DeliveryIdentity = { id: string; formSubmissionId: string; version: number };

export function finishDelivery(
  prisma: PrismaClient,
  log: DeliveryIdentity,
  outcome: DeliveryOutcome,
  expired = false
) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const done = await tx.odooSyncLog.updateMany({
      where: {
        ...simulationScope,
        id: log.id,
        version: log.version,
        formSubmissionId: log.formSubmissionId,
        status: "RETRYING",
        leaseUntil: expired ? { lte: now } : { gt: now }
      },
      data: { ...outcome, leaseUntil: null, version: { increment: 1 } }
    });
    if (done.count !== 1) return false;
    await tx.formSubmission.update({
      where: { id: log.formSubmissionId },
      data: { odooSyncStatus: outcome.status }
    });
    await tx.auditLog.create({
      data: {
        action: "odoo.simulation_outcome",
        entityType: "OdooSyncLog",
        entityId: log.id,
        metadata: {
          expectedVersion: log.version,
          finalVersion: log.version + 1,
          toStatus: outcome.status,
          needsReview: outcome.needsReview,
          errorCode: outcome.lastError
        }
      }
    });
    return true;
  });
}
