import { BadRequestException, ConflictException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import type { SystemMailer } from "../system-mail/system-mailer.js";
import { captureDelivery } from "../odoo/odoo-policy.js";
import type { OdooQueueService } from "../odoo/odoo-queue.service.js";
import type { PublicServiceRequestDto } from "./dto/public.dto.js";
import { formReceipt, intakeHash, lockIntake, repeatedForm } from "./intake-repeats.js";

async function replay(
  db: Pick<Prisma.TransactionClient, "formSubmission">,
  idempotencyKey: string,
  fingerprint: string
) {
  const previous = await db.formSubmission.findUnique({
    where: { idempotencyKey },
    select: {
      ...formReceipt,
      odooLogs: { where: { idempotencyKey }, select: { payloadSnapshot: true }, take: 1 }
    }
  });
  if (!previous) return null;
  const { odooLogs, ...receipt } = previous;
  const snapshot = odooLogs[0]?.payloadSnapshot;
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    Array.isArray(snapshot) ||
    snapshot.fingerprint !== fingerprint
  )
    throw new ConflictException("Request key conflict.");
  return { ...receipt, enqueue: { queued: false } };
}

export async function submitContact(
  db: PrismaService,
  queue: OdooQueueService,
  dto: PublicServiceRequestDto,
  mail?: Pick<SystemMailer, "notify">
) {
  if (
    !dto.requestTypeId ||
    !dto.message ||
    dto.pricingModuleIds !== undefined ||
    dto.teamSize !== undefined ||
    !z.uuidv4().optional().safeParse(dto.idempotencyKey).success
  ) {
    throw new BadRequestException("Invalid service request.");
  }
  const key = dto.idempotencyKey ? `contact-${dto.idempotencyKey.toLowerCase()}` : randomUUID();
  const fields = {
    city: dto.city,
    companyName: dto.companyName,
    country: dto.country,
    email: dto.email,
    fullName: dto.fullName,
    message: dto.message,
    phone: dto.phone,
    requestTypeId: dto.requestTypeId
  };
  const mediaIds = dto.attachmentMediaIds ?? [];
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([fields, mediaIds]))
    .digest("hex");
  if (dto.idempotencyKey) {
    const prior = await replay(db, key, fingerprint);
    if (prior) return prior;
  }
  const dedupeHash = intakeHash("contact", fields, [
    fields.requestTypeId,
    fields.fullName,
    fields.companyName,
    fields.country,
    fields.city,
    fields.message,
    [...mediaIds].sort()
  ]);
  const intent = { idempotencyKey: key, fingerprint, dedupeHash };
  const save = () =>
    db.$transaction(
      async (tx) => {
        const alias = await lockIntake(tx, intent);
        if (alias?.formSubmission) return { repeat: alias.formSubmission };
        if (dto.idempotencyKey) {
          const prior = await replay(tx, key, fingerprint);
          if (prior) return { repeat: prior };
        }
        const requestType = await tx.requestType.findFirst({
          where: { id: dto.requestTypeId, isActive: true, key: { not: "pricing_quote" } },
          select: { id: true, key: true }
        });
        if (!requestType) throw new BadRequestException("Select an active request type.");
        if (mediaIds.length) {
          const media = await tx.mediaFile.count({
            where: {
              id: { in: mediaIds },
              deletedAt: null,
              category: { in: ["DOCUMENT", "PDF", "IMAGE", "OTHER"] }
            }
          });
          if (media !== mediaIds.length)
            throw new BadRequestException("One or more attachments are invalid.");
        }
        const repeat = await repeatedForm(tx, intent);
        if (repeat) return { repeat };
        const delivery = await captureDelivery(tx, requestType.key);
        const receipt = await tx.formSubmission.create({
          data: {
            ...fields,
            dedupeHash,
            idempotencyKey: key,
            attachmentsJson: mediaIds.length ? { mediaIds } : undefined
          },
          select: formReceipt
        });
        const log = await tx.odooSyncLog.create({
          data: {
            ...delivery,
            formSubmissionId: receipt.id,
            idempotencyKey: key,
            payloadSnapshot: { fingerprint }
          },
          select: { id: true, version: true }
        });
        return { receipt, log, delivery };
      },
      { isolationLevel: "ReadCommitted" }
    );
  let saved;
  try {
    saved = await save();
  } catch (error) {
    if (
      dto.idempotencyKey &&
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const prior = await replay(db, key, fingerprint);
      if (prior) return prior;
    }
    throw error;
  }
  if (saved.repeat) return { ...saved.repeat, enqueue: { queued: false } };
  const { receipt, log, delivery } = saved;
  mail?.notify("CONTACT");
  const enqueue =
    delivery.simulation || delivery.liveBinding
      ? await queue.enqueueSyncJob({
          formSubmissionId: receipt.id,
          idempotencyKey: key,
          syncLogId: log.id,
          targetObject: delivery.targetObject,
          version: log.version
        })
      : { queued: false };
  if ((delivery.simulation || delivery.liveBinding) && !enqueue.queued) mail?.notify("INTEGRATION");
  return { ...receipt, enqueue: { queued: enqueue.queued } };
}
