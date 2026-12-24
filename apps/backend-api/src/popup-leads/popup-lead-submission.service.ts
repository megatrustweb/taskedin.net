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
import { captureDelivery } from "../odoo/odoo-policy.js";
import { OdooQueueService } from "../odoo/odoo-queue.service.js";
import { intakeHash, lockIntake, popupReceipt, repeatedPopup } from "../public/intake-repeats.js";
import { resolvePopupLeadContext } from "./popup-lead-context.js";
import { SystemMailer } from "../system-mail/system-mailer.js";

type ReceiptRow = { id: string; status: "NEW" | "IN_PROGRESS" | "RESOLVED"; createdAt: Date };

@Injectable()
export class PopupLeadSubmissionService {
  private readonly logger = new Logger(PopupLeadSubmissionService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SystemMailer) private readonly mail?: SystemMailer,
    @Inject(OdooQueueService) private readonly queue?: OdooQueueService
  ) {}

  async submit(input: PopupLeadSubmissionInput): Promise<PopupLeadReceipt> {
    const dedupeHash = intakeHash("popup", input, [
      input.popupCampaignId,
      input.firstName,
      input.lastName,
      input.companyName,
      input.role
    ]);
    const submissionKey = input.idempotencyKey.toLowerCase();
    const idempotencyKey = `popup-lead-${submissionKey}`;
    const intent = { idempotencyKey, fingerprint: dedupeHash, dedupeHash };
    try {
      const existing = await this.findByIdempotencyKey(this.prisma, input.idempotencyKey);
      if (existing) return toReceipt(checkReplay(existing, input, dedupeHash));

      const created = await this.prisma.$transaction(
        async (transaction) => {
          const alias = await lockIntake(transaction, intent);
          if (alias?.popupLeadSubmission)
            return { receipt: alias.popupLeadSubmission, fresh: false };
          const repeated = await this.findByIdempotencyKey(transaction, submissionKey);
          if (repeated) return { receipt: checkReplay(repeated, input, dedupeHash), fresh: false };

          const context = await resolvePopupLeadContext(transaction, input);
          const previous = await repeatedPopup(transaction, intent);
          if (previous) return { receipt: previous, fresh: false };

          const delivery = await captureDelivery(
            transaction,
            "popup_lead",
            context.popupCampaignId
          );
          const routed = delivery.simulation || !!delivery.liveBinding;
          const receipt = await transaction.popupLeadSubmission.create({
            data: {
              ...input,
              ...context,
              idempotencyKey: submissionKey,
              dedupeHash,
              ...(routed ? { odooSyncStatus: "PENDING" as const } : {})
            },
            select: popupReceipt
          });
          const log = routed
            ? await transaction.odooSyncLog.create({
                data: { ...delivery, popupLeadSubmissionId: receipt.id, idempotencyKey },
                select: { id: true, version: true }
              })
            : undefined;
          return { receipt, fresh: true, log };
        },
        { isolationLevel: "ReadCommitted" }
      );
      if (created.fresh) this.mail?.notify("POPUP");
      if (created.log) {
        const result = await this.queue?.enqueueSyncJob({
          popupLeadSubmissionId: created.receipt.id,
          idempotencyKey,
          syncLogId: created.log.id,
          version: created.log.version,
          targetObject: "CRM_LEAD"
        });
        if (!result?.queued) this.mail?.notify("INTEGRATION");
      }
      return toReceipt(created.receipt);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (isIdempotencyConflict(error)) {
        const raced = await this.safeRaceLookup(submissionKey);
        if (raced) return toReceipt(checkReplay(raced, input, dedupeHash));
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
      select: { ...popupReceipt, popupCampaignId: true, dedupeHash: true }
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
  row: ReceiptRow & { popupCampaignId: string | null; dedupeHash: string | null },
  input: PopupLeadSubmissionInput,
  dedupeHash: string
) {
  if (
    row.popupCampaignId !== input.popupCampaignId ||
    (row.dedupeHash && row.dedupeHash !== dedupeHash)
  ) {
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
