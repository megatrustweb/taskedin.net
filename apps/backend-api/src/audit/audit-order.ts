import { Prisma, type AuditLog } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import type { ListAuditQueryDto } from "./dto/audit.dto.js";

const summaryFields = {
  id: true,
  createdAt: true,
  actorId: true,
  action: true,
  entityType: true,
  entityId: true
} as const;

export function auditRows(
  prisma: PrismaService,
  query: ListAuditQueryDto,
  where: Prisma.AuditLogWhereInput
) {
  const direction = query.sortDirection === "asc" ? "asc" : "desc";
  const skip = (query.page - 1) * query.pageSize;
  if (query.sortBy !== "actor") {
    const field =
      query.sortBy === "action" || query.sortBy === "entityType" ? query.sortBy : "createdAt";
    return prisma.auditLog.findMany({
      where,
      select: summaryFields,
      orderBy: [{ [field]: direction }, { id: direction }],
      skip,
      take: query.pageSize
    });
  }
  // Audit records deliberately have no staff foreign key. A left join preserves deleted actors.
  const filters: Prisma.Sql[] = [];
  if (query.actorId) filters.push(Prisma.sql`a."actorId" = ${query.actorId}`);
  if (query.entityId) filters.push(Prisma.sql`a."entityId" = ${query.entityId}`);
  if (query.entityType) filters.push(Prisma.sql`a."entityType" = ${query.entityType}`);
  if (query.action) filters.push(Prisma.sql`a."action" LIKE ${query.action + "%"}`);
  if (query.from) filters.push(Prisma.sql`a."createdAt" >= ${new Date(query.from)}`);
  if (query.to) filters.push(Prisma.sql`a."createdAt" <= ${new Date(query.to)}`);
  return prisma.$queryRaw<Array<Pick<AuditLog, keyof typeof summaryFields>>>(Prisma.sql`
 SELECT a."id",a."createdAt",a."actorId",a."action",a."entityType",a."entityId"
 FROM "AuditLog" a LEFT JOIN "StaffUser" s ON s."id"=a."actorId"
 ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}` : Prisma.empty}
 ORDER BY LOWER(COALESCE(s."displayName",a."actorId")) ${direction === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`} NULLS LAST,a."createdAt" DESC,a."id" DESC
 LIMIT ${query.pageSize} OFFSET ${skip}
 `);
}
