import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { quoteTransitions } from "@taskedin/shared-types-validation";
import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import type { QuoteListDto, QuoteStageDto } from "./quotes.controller.js";
import { simulationCount, withOdooMode } from "./submission-odoo-mode.js";

const summary = {
  id: true,
  fullName: true,
  companyName: true,
  email: true,
  pricingPlanId: true,
  quoteStatus: true,
  quoteVersion: true,
  repeatCount: true,
  lastRepeatAt: true,
  quoteSnapshot: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.FormSubmissionSelect;

function displaySnapshot(value: Prisma.JsonValue, detailed = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { nameAr, nameEn, teamSize, modules, message } = value;
  return { nameAr, nameEn, teamSize, ...(detailed ? { modules, message } : {}) };
}

function quoteWhere(query: QuoteListDto): Prisma.FormSubmissionWhereInput {
  const search = query.search?.trim();
  const match = { contains: search, mode: "insensitive" as const };
  return {
    quoteStatus: query.stage ?? { not: null },
    pricingPlanId: query.plan || undefined,
    OR: search
      ? [
          { fullName: match },
          { email: match },
          { phone: match },
          { companyName: match },
          { id: match }
        ]
      : undefined
  };
}

@Injectable()
export class QuotesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list(query: QuoteListDto) {
    const { pageSize, page, sort, order } = query;
    const where = quoteWhere(query);
    const [totalItems, rows, plans] = await this.prisma.$transaction([
      this.prisma.formSubmission.count({ where }),
      this.prisma.formSubmission.findMany({
        where,
        select: summary,
        orderBy: [{ [sort]: order }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.pricingPlan.findMany({
        where: {
          OR: [{ status: "PUBLISHED", pricingType: "REQUEST_QUOTE" }, { quotes: { some: {} } }]
        },
        select: { id: true, nameAr: true, nameEn: true },
        orderBy: { ordering: "asc" }
      })
    ]);
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    return {
      items: rows.map(({ quoteSnapshot, ...row }) => ({
        ...row,
        quoteSnapshot: displaySnapshot(quoteSnapshot)
      })),
      plans,
      pagination: {
        totalItems,
        page,
        pageSize,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }
    };
  }

  async detail(id: string) {
    const row = await this.prisma.formSubmission.findFirst({
      where: { id, quoteStatus: { not: null } },
      select: {
        ...summary,
        phone: true,
        country: true,
        odooSyncStatus: true,
        _count: simulationCount,
        requestType: { select: { labelAr: true, labelEn: true } }
      }
    });
    if (!row) throw new NotFoundException("Quote request not found.");
    return { ...withOdooMode(row), quoteSnapshot: displaySnapshot(row.quoteSnapshot, true) };
  }

  async update(id: string, { stage, version }: QuoteStageDto, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.formSubmission.findUnique({
        where: { id },
        select: { quoteStatus: true }
      });
      if (!existing?.quoteStatus) throw new NotFoundException("Quote request not found.");
      if (!quoteTransitions[existing.quoteStatus].includes(stage)) {
        throw new ConflictException("Invalid quote stage transition.");
      }
      const changed = await tx.formSubmission.updateMany({
        where: { id, quoteStatus: existing.quoteStatus, quoteVersion: version },
        data: {
          quoteStatus: stage,
          quoteVersion: { increment: 1 },
          status: stage === "WON" || stage === "LOST" ? "RESOLVED" : "IN_PROGRESS"
        }
      });
      if (!changed.count)
        throw new ConflictException("The quote was updated. Refresh and try again.");
      await this.audit.write(
        {
          action: "pricing_quote.status_update",
          entityType: "FormSubmission",
          entityId: id,
          actorId,
          metadata: { before: existing.quoteStatus, after: stage }
        },
        tx
      );
    });
    return this.detail(id);
  }
}
