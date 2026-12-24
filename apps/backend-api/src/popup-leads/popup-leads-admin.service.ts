import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { simulationCount, withOdooMode } from "../forms/submission-odoo-mode.js";
import type { SearchPopupLeadsDto, UpdatePopupLeadStatusDto } from "./dto/admin-popup-leads.dto.js";

const leadSelect = {
  id: true,
  popupCampaignId: true,
  pageId: true,
  campaignNameAr: true,
  campaignNameEn: true,
  campaignPublicRevision: true,
  pagePath: true,
  language: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  companyName: true,
  role: true,
  status: true,
  repeatCount: true,
  lastRepeatAt: true,
  odooSyncStatus: true,
  _count: simulationCount,
  version: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.PopupLeadSubmissionSelect;

type LeadRow = Prisma.PopupLeadSubmissionGetPayload<{ select: typeof leadSelect }>;
type LeadView = ReturnType<typeof withOdooMode<LeadRow>>;

@Injectable()
export class PopupLeadsAdminService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async search(query: SearchPopupLeadsDto) {
    const where = searchWhere(query);
    const [totalItems, campaignOptions] = await Promise.all([
      this.prisma.popupLeadSubmission.count({ where }),
      this.prisma.popupCampaign.findMany({
        where: { kind: "CONTACT_FORM" },
        select: { id: true, nameAr: true, nameEn: true },
        orderBy: [{ nameEn: "asc" }, { id: "asc" }]
      })
    ]);
    const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
    const page = Math.min(query.page, totalPages);
    const primary = {
      [query.sort]: query.direction
    } as Prisma.PopupLeadSubmissionOrderByWithRelationInput;
    const items = await this.prisma.popupLeadSubmission.findMany({
      where,
      select: leadSelect,
      orderBy: [primary, { id: "asc" }],
      skip: (page - 1) * query.pageSize,
      take: query.pageSize
    });

    return {
      items: items.map(withOdooMode),
      pagination: {
        page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages
      },
      campaignOptions
    };
  }

  async get(id: string): Promise<LeadView> {
    const row = await this.prisma.popupLeadSubmission.findUnique({
      where: { id },
      select: leadSelect
    });
    if (!row) throw notFound();
    return withOdooMode(row);
  }

  updateStatus(id: string, dto: UpdatePopupLeadStatusDto, actorId?: string): Promise<LeadView> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.popupLeadSubmission.findUnique({
        where: { id },
        select: leadSelect
      });
      if (!current) throw notFound();
      if (current.version !== dto.expectedVersion) {
        throw optimisticConflict(dto.expectedVersion, current.version);
      }
      if (current.status === dto.status) return withOdooMode(current);

      const updated = await transaction.popupLeadSubmission.updateMany({
        where: { id, version: dto.expectedVersion },
        data: { status: dto.status, version: { increment: 1 } }
      });
      if (updated.count !== 1) throw optimisticConflict(dto.expectedVersion);

      await this.audit.write(
        {
          actorId,
          action: "popup_lead.status_update",
          entityType: "PopupLeadSubmission",
          entityId: id,
          metadata: {
            previousStatus: current.status,
            newStatus: dto.status,
            previousVersion: current.version,
            newVersion: current.version + 1
          }
        },
        transaction
      );

      const result = await transaction.popupLeadSubmission.findUnique({
        where: { id },
        select: leadSelect
      });
      if (!result) throw notFound();
      return withOdooMode(result);
    });
  }
}

function searchWhere(query: SearchPopupLeadsDto): Prisma.PopupLeadSubmissionWhereInput {
  const search = query.q || undefined;
  return {
    status: query.status,
    popupCampaignId: query.popupCampaignId,
    OR: search
      ? ["firstName", "lastName", "email", "phone", "companyName", "role"].map((field) => ({
          [field]: { contains: search, mode: "insensitive" }
        }))
      : undefined
  };
}

function notFound() {
  return new NotFoundException({
    code: "POPUP_LEAD_NOT_FOUND",
    message: "Popup lead not found."
  });
}

function optimisticConflict(expectedVersion: number, currentVersion?: number) {
  return new ConflictException({
    code: "POPUP_LEAD_CONFLICT",
    message: "This popup lead changed after it was opened. Reload and try again.",
    expectedVersion,
    currentVersion
  });
}
