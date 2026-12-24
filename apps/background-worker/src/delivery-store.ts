import type { Prisma, PrismaClient } from "@taskedin/database/client";
import { odooDeliverySelect } from "@taskedin/odoo";
import {
  odooRoutesSchema,
  odooSettingsInputSchema,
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

type DeliveryStore = Pick<
  Prisma.TransactionClient,
  "odooSettings" | "odooSyncLog" | "integrationProfile"
>;

function deliveryScope(binding?: string | null) {
  return binding
    ? { ...simulationScope, simulation: false, liveBinding: binding }
    : simulationScope;
}
export async function activeBinding(db: DeliveryStore) {
  const profile = await db.integrationProfile.findFirst({
    where: { id: "odoo", active: true, rotating: false },
    select: { binding: true }
  });
  return profile?.binding ?? null;
}

export async function deliveryPolicy(db: DeliveryStore, live = false) {
  const policy = await db.odooSettings.findUnique({
    where: { id: "odoo" },
    select: {
      enabled: true,
      routes: true,
      popupCampaignIds: true,
      maxAttempts: true,
      backoffMs: true
    }
  });
  if (!policy || !(live || policy.enabled)) return null;
  const routes = odooRoutesSchema.safeParse(policy.routes);
  const ids = odooSettingsInputSchema.shape.popupCampaignIds.safeParse(policy.popupCampaignIds);
  if (!routes.success || !routes.data.length || !ids.success) return null;
  return {
    routes: routes.data,
    popupCampaignIds: ids.data ?? [],
    retry: { maxAttempts: policy.maxAttempts, backoffMs: policy.backoffMs }
  };
}

type Policy = NonNullable<Awaited<ReturnType<typeof deliveryPolicy>>>;

export function dueLogs({ routes, popupCampaignIds }: Policy, now: Date, binding?: string | null) {
  return {
    ...deliveryScope(binding),
    routeKey: { in: routes },
    OR: [
      {
        formSubmissionId: { not: null },
        popupLeadSubmissionId: null,
        // The Admin simulator creates a test form even for a popup-only policy.
        ...(binding
          ? { routeKey: { not: "popup_lead" }, formSubmission: { odooTest: false } }
          : { OR: [{ routeKey: { not: "popup_lead" } }, { formSubmission: { odooTest: true } }] })
      },
      {
        formSubmissionId: null,
        popupLeadSubmissionId: { not: null },
        routeKey: "popup_lead",
        popupLeadSubmission: {
          popupCampaignId: popupCampaignIds.length ? { in: popupCampaignIds } : { not: null }
        }
      }
    ],
    status: { in: ["PENDING", "RETRYING"] },
    retryAt: { lte: now },
    leaseUntil: null
  } satisfies Prisma.OdooSyncLogWhereInput;
}

type SubmissionIdentity = {
  formSubmissionId?: string | null;
  popupLeadSubmissionId?: string | null;
};

function ownerFilter({ formSubmissionId, popupLeadSubmissionId }: SubmissionIdentity) {
  if (Boolean(formSubmissionId) === Boolean(popupLeadSubmissionId))
    throw new Error("ODOO_INVALID_JOB");
  return {
    formSubmissionId: formSubmissionId ?? null,
    popupLeadSubmissionId: popupLeadSubmissionId ?? null
  };
}

function setOwnerStatus(
  tx: Prisma.TransactionClient,
  source: SubmissionIdentity,
  odooSyncStatus: DeliveryOutcome["status"]
) {
  const data = { odooSyncStatus };
  if (source.popupLeadSubmissionId)
    return tx.popupLeadSubmission.update({ where: { id: source.popupLeadSubmissionId }, data });
  if (source.formSubmissionId)
    return tx.formSubmission.update({ where: { id: source.formSubmissionId }, data });
  throw new Error("ODOO_INVALID_JOB");
}

export function expiredLeases(now: Date, live = false) {
  return {
    ...simulationScope,
    ...(live ? { simulation: false, liveBinding: { not: null } } : {}),
    status: "RETRYING",
    leaseUntil: { lte: now }
  } satisfies Prisma.OdooSyncLogWhereInput;
}

// Only the matching queued version can claim this request. No adapter I/O runs
// inside the transaction, and a duplicate cannot read the customer's payload.
export function claimDelivery(prisma: PrismaClient, job: OdooSyncJobPayload, live = false) {
  return prisma.$transaction(async (tx) => {
    const binding = live ? await activeBinding(tx) : null;
    if (live && !binding) return null;
    const policy = await deliveryPolicy(tx, live);
    if (!policy) return null;
    const popup = Boolean(job.popupLeadSubmissionId);
    const prefix = "popup-lead-";
    if (popup && !job.idempotencyKey.startsWith(prefix)) return null;
    const now = new Date();
    const claim = await tx.odooSyncLog.updateMany({
      where: {
        ...dueLogs(policy, now, binding),
        ...ownerFilter(job),
        id: job.syncLogId,
        version: job.version,
        idempotencyKey: job.idempotencyKey,
        ...(popup
          ? { popupLeadSubmission: { idempotencyKey: job.idempotencyKey.slice(prefix.length) } }
          : { formSubmission: { idempotencyKey: job.idempotencyKey } })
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
    await setOwnerStatus(tx, job, "RETRYING");
    const log = await tx.odooSyncLog.findUniqueOrThrow({
      where: { id: job.syncLogId },
      select: {
        id: true,
        version: true,
        attemptCount: true,
        liveBinding: true,
        ...odooDeliverySelect
      }
    });
    return { ...log, retry: policy.retry };
  });
}

type DeliveryIdentity = SubmissionIdentity & {
  id: string;
  version: number;
  liveBinding?: string | null;
};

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
        ...deliveryScope(log.liveBinding),
        id: log.id,
        version: log.version,
        ...ownerFilter(log),
        status: "RETRYING",
        leaseUntil: expired ? { lte: now } : { gt: now }
      },
      data: {
        ...outcome,
        verifiedAt: log.liveBinding && outcome.status === "SUCCESS" ? now : null,
        leaseUntil: null,
        version: { increment: 1 }
      }
    });
    if (done.count !== 1) return false;
    await setOwnerStatus(tx, log, outcome.status);
    await tx.auditLog.create({
      data: {
        action: log.liveBinding ? "odoo.delivery_outcome" : "odoo.simulation_outcome",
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
