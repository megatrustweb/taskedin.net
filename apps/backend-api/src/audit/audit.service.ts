import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { PrismaService } from "../database/prisma.service.js";
import type { ListAuditQueryDto } from "./dto/audit.dto.js";
import { auditRows } from "./audit-order.js";
import { projectAuditMetadata } from "./audit-projection.js";

export interface WriteAuditLogInput {
  actorId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

type AuditDb = Pick<Prisma.TransactionClient, "auditLog">;

@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  write(input: WriteAuditLogInput, client: AuditDb = this.prisma) {
    return client.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata as Prisma.InputJsonValue | undefined
      }
    });
  }

  async list(query: ListAuditQueryDto) {
    const where: Prisma.AuditLogWhereInput = {
      actorId: query.actorId,
      action: query.action ? { startsWith: query.action } : undefined,
      entityType: query.entityType,
      entityId: query.entityId,
      createdAt:
        query.from || query.to
          ? {
              gte: query.from ? new Date(query.from) : undefined,
              lte: query.to ? new Date(query.to) : undefined
            }
          : undefined
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      auditRows(this.prisma, query, where)
    ]);
    const actors = await this.actorMap(rows.map(({ actorId }) => actorId));
    return {
      items: rows.map((row) => summary(row, actors)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize)
    };
  }

  async get(id: string) {
    const row = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!row)
      throw new NotFoundException({
        code: "AUDIT_LOG_NOT_FOUND",
        message: "Audit event not found."
      });
    const actors = await this.actorMap([row.actorId]);
    return { ...summary(row, actors), metadata: projectAuditMetadata(row.action, row.metadata) };
  }

  private async actorMap(actorIds: Array<string | null>) {
    const ids = [...new Set(actorIds.filter((id): id is string => Boolean(id)))];
    const staff = ids.length
      ? await this.prisma.staffUser.findMany({
          where: { id: { in: ids } },
          select: { id: true, displayName: true }
        })
      : [];
    return new Map(staff.map((actor) => [actor.id, actor.displayName]));
  }
}

function summary(
  row: {
    id: string;
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: Date;
  },
  actors: Map<string, string>
) {
  return {
    id: row.id,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId ?? row.id,
    actor: row.actorId
      ? { id: row.actorId, displayName: actors.get(row.actorId) ?? row.actorId }
      : null,
    createdAt: row.createdAt.toISOString()
  };
}
