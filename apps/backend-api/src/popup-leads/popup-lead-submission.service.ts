import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger
} from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import type { PopupLeadReceipt, PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";

import { PrismaService } from "../database/prisma.service.js";
import { resolvePopupLeadContext } from "./popup-lead-context.js";
import { SystemMailer } from "../system-mail/system-mailer.js";

const receiptSelect = { id: true, status: true, createdAt: true } as const;
type ReceiptRow = { id: string; status: "NEW" | "IN_PROGRESS" | "RESOLVED"; createdAt: Date };

@Injectable()
export class PopupLeadSubmissionService {
  private readonly logger = new Logger(PopupLeadSubmissionService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SystemMailer) private readonly mail?: SystemMailer
  ) {}

  async submit(input: PopupLeadSubmissionInput): Promise<PopupLeadReceipt> {
    try {
      const existing = await this.findByIdempotencyKey(this.prisma, input.idempotencyKey);
      if (existing) return toReceipt(checkReplay(existing, input));

      const created = await this.prisma.$transaction(async (transaction) => {
        const repeated = await this.findByIdempotencyKey(transaction, input.idempotencyKey);
        if (repeated) return { receipt: checkReplay(repeated, input), fresh: false };

        const context = await resolvePopupLeadContext(transaction, input);
        const receipt = await transaction.popupLeadSubmission.create({
          data: {
            ...context,
            ...input,
            language: context.language
          },
          select: receiptSelect
        });
        return { receipt, fresh: true };
      });
      if (created.fresh) this.mail?.notify("POPUP");
      return toReceipt(created.receipt);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (isIdempotencyConflict(error)) {
        const raced = await this.safeRaceLookup(input.idempotencyKey);
        if (raced) return toReceipt(checkReplay(raced, input));
      }
      this.logger.error({ code: "popup_lead.submission_failed" });
      throw new InternalServerErrorException({
        code: "POPUP_LEAD_FAILED",
        message: "We could not send your details. Please try again."
      });
    }
  }

  private findByIdempotencyKey(
    client: Pick<Prisma.TransactionClient, "popupLeadSubmission">,
    idempotencyKey: string
  ) {
    return client.popupLeadSubmission.findUnique({
      where: { idempotencyKey },
      select: { ...receiptSelect, popupCampaignId: true }
    });
  }

  private async safeRaceLookup(idempotencyKey: string) {
    try {
      return await this.findByIdempotencyKey(this.prisma, idempotencyKey);
    } catch {
      return null;
    }
  }
}

function checkReplay(
  row: ReceiptRow & { popupCampaignId: string | null },
  input: PopupLeadSubmissionInput
) {
  if (row.popupCampaignId !== input.popupCampaignId) {
    throw new ConflictException({
      code: "POPUP_LEAD_UNAVAILABLE",
      message: "This popup is no longer available. Reload the page and try again."
    });
  }
  return row;
}

function isIdempotencyConflict(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2002") {
    return false;
  }
  const target =
    "meta" in error ? (error.meta as { target?: unknown } | undefined)?.target : undefined;
  return Array.isArray(target)
    ? target.length === 1 && target[0] === "idempotencyKey"
    : target === "PopupLeadSubmission_idempotencyKey_key";
}

function toReceipt(row: ReceiptRow): PopupLeadReceipt {
  return { id: row.id, status: row.status, createdAt: row.createdAt.toISOString() };
}
