import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { Prisma, type RequestStatus, type RequestType } from "@taskedin/database/client";
import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  requestTypeKeyPattern,
  type CreateRequestTypeDto,
  type UpdateRequestTypeDto
} from "./dto/forms.dto.js";
import { csvSpreadsheetCell } from "./spreadsheet-cell.js";
import { simulationCount, withOdooMode } from "./submission-odoo-mode.js";

function staleRequestType() {
  return new ConflictException({
    code: "REQUEST_TYPE_STALE",
    message: "Request type changed. Reload and review your changes."
  });
}

@Injectable()
export class FormsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly audit: AuditService
  ) {}

  requestTypes() {
    return this.prisma.requestType.findMany({ orderBy: { ordering: "asc" } });
  }

  createRequestType(dto: CreateRequestTypeDto, actorId?: string) {
    return this.writeRequestType("create", actorId, (tx) => tx.requestType.create({ data: dto }));
  }

  updateRequestType(id: string, dto: UpdateRequestTypeDto, actorId?: string) {
    return this.writeRequestType("update", actorId, async (tx) => {
      const existing = await tx.requestType.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException("Request type not found.");
      if (dto.updatedAt !== undefined && dto.updatedAt !== existing.updatedAt.toISOString()) {
        throw staleRequestType();
      }
      if (
        existing.key === "pricing_quote" &&
        (dto.key !== existing.key || dto.isActive === false)
      ) {
        throw new ConflictException({
          code: "REQUEST_TYPE_RESERVED",
          message: "The default pricing quote request type must remain active."
        });
      }
      if (dto.key !== existing.key && !requestTypeKeyPattern.test(dto.key)) {
        throw new BadRequestException({
          code: "VALIDATION_FAILED",
          message: "Review the highlighted fields.",
          issues: [{ path: "key", code: "INVALID" }]
        });
      }
      if (
        dto.isActive === false &&
        (await tx.pricingPlan.count({
          where: { pricingType: "REQUEST_QUOTE", quoteRequestTypeId: id }
        }))
      ) {
        throw new ConflictException({
          code: "REQUEST_TYPE_LINKED",
          message: "Reassign linked quote plans before disabling this request type."
        });
      }
      const { key, labelAr, labelEn, ordering, isActive } = dto;
      return tx.requestType.update({
        where: { id, updatedAt: existing.updatedAt },
        data: { key, labelAr, labelEn, ordering, isActive }
      });
    });
  }

  private async writeRequestType(
    action: "create" | "update",
    actorId: string | undefined,
    write: (tx: Prisma.TransactionClient) => Promise<RequestType>
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const saved = await write(tx);
          await this.audit.write(
            {
              actorId,
              action: `request_type.${action}`,
              entityType: "RequestType",
              entityId: saved.id
            },
            tx
          );
          return saved;
        },
        { isolationLevel: "Serializable" }
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new ConflictException({
            code: "REQUEST_TYPE_KEY_TAKEN",
            message: "This request type key is already in use."
          });
        }
        if (error.code === "P2025" || error.code === "P2034") throw staleRequestType();
      }
      throw error;
    }
  }

  async submissions(includeQuotes = false) {
    const rows = await this.prisma.formSubmission.findMany({
      where: { odooTest: false, ...(includeQuotes ? {} : { quoteStatus: null }) },
      omit: { dedupeHash: true, idempotencyKey: true },
      include: { requestType: true, _count: simulationCount },
      orderBy: { createdAt: "desc" }
    });
    return rows.map(withOdooMode);
  }

  async exportSubmissionsCsv(includeQuotes = false) {
    const rows = await this.submissions(includeQuotes);
    const header = [
      "id",
      "fullName",
      "companyName",
      "email",
      "phone",
      "country",
      "city",
      "requestType",
      "status",
      "odooSyncStatus",
      "createdAt"
    ];
    const body = rows.map((row) =>
      [
        row.id,
        row.fullName,
        row.companyName ?? "",
        row.email,
        row.phone ?? "",
        row.country ?? "",
        row.city ?? "",
        row.requestType?.key ?? "",
        row.status,
        row.odooSimulation ? "SIMULATION_" + row.odooSyncStatus : row.odooSyncStatus,
        row.createdAt.toISOString()
      ]
        .map(csvSpreadsheetCell)
        .join(",")
    );
    return [header.join(","), ...body].join("\n");
  }

  async submission(id: string) {
    const row = await this.prisma.formSubmission.findUnique({
      where: { id, quoteStatus: null, odooTest: false },
      omit: { dedupeHash: true, idempotencyKey: true },
      include: { requestType: true, _count: simulationCount }
    });
    return row ? withOdooMode(row) : null;
  }

  async updateSubmissionStatus(id: string, status: RequestStatus, actorId?: string) {
    const result = await this.prisma.formSubmission.update({
      where: { id, quoteStatus: null, odooTest: false },
      omit: { dedupeHash: true, idempotencyKey: true },
      data: { status },
      include: { _count: simulationCount }
    });
    await this.audit.write({
      actorId,
      action: "form_submission.status_update",
      entityType: "FormSubmission",
      entityId: id
    });
    return withOdooMode(result);
  }
}
