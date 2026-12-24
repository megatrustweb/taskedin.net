import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  isOdooErrorCode,
  odooLogStatusSchema,
  type OdooLogPage,
  type OdooLogView,
  type OdooSettingsView
} from "@taskedin/shared-types-validation";
import { z } from "zod";
import type { PrismaService } from "../database/prisma.service.js";
import { allowsSimulation, currentPolicy } from "./odoo-policy.js";

const pagination = z.strictObject({
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .transform(Number)
    .optional(),
  pageSize: z
    .string()
    .regex(/^(?:[1-9]\d?|100)$/)
    .transform(Number)
    .optional(),
  status: odooLogStatusSchema.optional()
});

const fields = {
  id: true,
  version: true,
  formSubmissionId: true,
  popupLeadSubmissionId: true,
  verifiedAt: true,
  formSubmission: { select: { odooTest: true, repeatCount: true, lastRepeatAt: true } },
  popupLeadSubmission: { select: { popupCampaignId: true, repeatCount: true, lastRepeatAt: true } },
  routeKey: true,
  status: true,
  targetObject: true,
  attemptCount: true,
  updatedAt: true,
  externalRecordId: true,
  retryAt: true,
  lastError: true,
  needsReview: true,
  simulation: true,
  liveBinding: true,
  leaseUntil: true
} satisfies Prisma.OdooSyncLogSelect;
type Row = Prisma.OdooSyncLogGetPayload<{ select: typeof fields }>;

export function retryAllowed(
  log: Pick<
    Row,
    | "status"
    | "externalRecordId"
    | "needsReview"
    | "leaseUntil"
    | "simulation"
    | "liveBinding"
    | "targetObject"
    | "routeKey"
  > & {
    formSubmission?: { odooTest: boolean } | null;
    popupLeadSubmission?: { popupCampaignId: string | null } | null;
  },
  policy: OdooSettingsView & { liveBinding?: string }
) {
  return (
    (!log.formSubmission?.odooTest || log.simulation) &&
    (!log.popupLeadSubmission ||
      (!!log.popupLeadSubmission.popupCampaignId &&
        (!policy.popupCampaignIds?.length ||
          policy.popupCampaignIds.includes(log.popupLeadSubmission.popupCampaignId)))) &&
    log.status === "FAILED" &&
    log.externalRecordId === null &&
    !log.needsReview &&
    log.leaseUntil === null &&
    log.targetObject === "CRM_LEAD" &&
    (log.simulation
      ? allowsSimulation(policy, log.routeKey)
      : Boolean(
          policy.liveActive &&
          log.liveBinding &&
          log.liveBinding === policy.liveBinding &&
          policy.routes.some((r) => r === log.routeKey)
        ))
  );
}

export function canVerify(
  row: Pick<
    Row,
    "simulation" | "targetObject" | "liveBinding" | "leaseUntil" | "status" | "needsReview"
  >,
  binding?: string
) {
  return (
    !!binding &&
    !row.simulation &&
    row.targetObject === "CRM_LEAD" &&
    row.liveBinding === binding &&
    (!row.leaseUntil || row.leaseUntil.getTime() <= Date.now()) &&
    (row.status === "SUCCESS" || (row.status === "FAILED" && row.needsReview))
  );
}

function project(row: Row, policy: OdooSettingsView & { checkBinding?: string }): OdooLogView {
  const source = row.formSubmission ?? row.popupLeadSubmission;
  return {
    id: row.id,
    formSubmissionId: row.formSubmissionId,
    popupLeadSubmissionId: row.popupLeadSubmissionId,
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    repeatCount: source?.repeatCount ?? 0,
    lastRepeatAt: source?.lastRepeatAt?.toISOString() ?? null,
    test: row.formSubmission?.odooTest ?? false,
    canVerify: canVerify(row, policy.checkBinding),
    status: row.status,
    targetObject: row.targetObject,
    attemptCount: row.attemptCount,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    retryAt: row.retryAt?.toISOString() ?? null,
    simulation: row.simulation,
    live: Boolean(row.liveBinding),
    needsReview: row.needsReview,
    canRetry: retryAllowed(row, policy),
    externalRecordId:
      row.externalRecordId && /^(?:SIM-)?[1-9]\d{0,19}$/.test(row.externalRecordId)
        ? row.externalRecordId
        : null,
    lastError:
      (row.simulation || row.liveBinding) && isOdooErrorCode(row.lastError)
        ? row.lastError
        : row.lastError
          ? "ODOO_FAILED"
          : null
  };
}

export async function logDetail(db: PrismaService, id: string) {
  const row = await db.odooSyncLog.findUnique({ where: { id }, select: fields });
  if (!row) throw new NotFoundException();
  return project(row, await currentPolicy(db));
}

export async function logPage(db: PrismaService, query: unknown): Promise<OdooLogPage> {
  const parsed = pagination.safeParse(query);
  if (!parsed.success) throw new BadRequestException("Invalid synchronization filters.");
  const { page = 1, pageSize = 20, status } = parsed.data;
  const [rows, groups, policy] = await db.$transaction(
    async (tx) =>
      Promise.all([
        tx.odooSyncLog.findMany({
          where: { status },
          select: fields,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        tx.odooSyncLog.groupBy({ by: ["status"], _count: { _all: true } }),
        currentPolicy(tx)
      ]),
    { isolationLevel: "RepeatableRead" }
  );
  const counts = { PENDING: 0, SUCCESS: 0, FAILED: 0, RETRYING: 0 };
  for (const group of groups) counts[group.status] = group._count._all;
  const total = status ? counts[status] : Object.values(counts).reduce((sum, n) => sum + n, 0);
  return {
    items: rows.map((row) => project(row, policy)),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
    counts
  };
}
