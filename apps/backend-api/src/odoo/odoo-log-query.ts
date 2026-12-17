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
    | "targetObject"
    | "routeKey"
  >,
  policy: OdooSettingsView
) {
  return (
    log.status === "FAILED" &&
    log.externalRecordId === null &&
    !log.needsReview &&
    log.leaseUntil === null &&
    log.simulation &&
    log.targetObject === "CRM_LEAD" &&
    allowsSimulation(policy, log.routeKey)
  );
}

function project(row: Row, policy: OdooSettingsView): OdooLogView {
  return {
    id: row.id,
    formSubmissionId: row.formSubmissionId,
    status: row.status,
    targetObject: row.targetObject,
    attemptCount: row.attemptCount,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    retryAt: row.retryAt?.toISOString() ?? null,
    simulation: row.simulation,
    needsReview: row.needsReview,
    canRetry: retryAllowed(row, policy),
    externalRecordId:
      row.externalRecordId && /^(?:SIM-)?[1-9]\d{0,19}$/.test(row.externalRecordId)
        ? row.externalRecordId
        : null,
    lastError:
      row.simulation && isOdooErrorCode(row.lastError)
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
