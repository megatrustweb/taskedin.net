import { BadRequestException, ConflictException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Prisma } from "@taskedin/database/client";
import {
  publicPricingQuoteSchema,
  type PublicPricingQuoteInput
} from "@taskedin/shared-types-validation";
import type { PrismaService } from "../database/prisma.service.js";
import type { SystemMailer } from "../system-mail/system-mailer.js";
import type { OdooQueueService } from "../odoo/odoo-queue.service.js";
import { captureDelivery } from "../odoo/odoo-policy.js";
import type { PublicServiceRequestDto } from "./dto/public.dto.js";
import { intakeHash, lockIntake, repeatedForm } from "./intake-repeats.js";

function quoteFingerprint(input: PublicPricingQuoteInput) {
  const { fullName, companyName, email, phone, country, teamSize, pricingPlanId, message } = input;
  return createHash("sha256")
    .update(
      JSON.stringify([
        pricingPlanId,
        fullName,
        companyName,
        email,
        phone,
        country,
        teamSize,
        [...(input.pricingModuleIds ?? [])].sort(),
        message?.trim() ?? ""
      ])
    )
    .digest("hex");
}

async function prepareQuote(tx: Prisma.TransactionClient, input: PublicPricingQuoteInput) {
  const plan = await tx.pricingPlan.findFirst({
    where: { id: input.pricingPlanId, status: "PUBLISHED", pricingType: "REQUEST_QUOTE" },
    select: {
      id: true,
      key: true,
      nameAr: true,
      nameEn: true,
      quoteRequestTypeId: true,
      modules: {
        where: { pricingModuleId: { in: input.pricingModuleIds ?? [] } },
        select: { pricingModule: { select: { id: true, nameAr: true, nameEn: true } } },
        orderBy: { pricingModuleId: "asc" }
      }
    }
  });
  if (!plan || plan.modules.length !== (input.pricingModuleIds?.length ?? 0)) {
    throw new BadRequestException("Select a published quote plan and its available modules.");
  }
  const type = await tx.requestType.findFirst({
    where: {
      isActive: true,
      ...(plan.quoteRequestTypeId ? { id: plan.quoteRequestTypeId } : { key: "pricing_quote" })
    },
    select: { id: true }
  });
  if (!type) throw new BadRequestException("Quote requests are unavailable for this plan.");
  const modules = plan.modules.map((item) => item.pricingModule);
  const snapshot = {
    key: plan.key,
    nameAr: plan.nameAr,
    nameEn: plan.nameEn,
    modules,
    teamSize: input.teamSize,
    message: input.message?.trim() ?? "",
    fingerprint: quoteFingerprint(input)
  };
  // The existing delivery worker uses FormSubmission.message as the CRM description.
  const message = [
    `Pricing quote — ${plan.nameEn || plan.nameAr} (${plan.key})`,
    `Team size — ${input.teamSize}`,
    ...modules.map((module) => `• ${module.nameEn || module.nameAr}`),
    snapshot.message
  ]
    .filter(Boolean)
    .join("\n");
  return { requestTypeId: type.id, snapshot, message };
}

async function replayQuote(
  prisma: Pick<Prisma.TransactionClient, "formSubmission">,
  key: string,
  input: PublicPricingQuoteInput
) {
  const prior = await prisma.formSubmission.findUnique({
    where: { idempotencyKey: key },
    select: { id: true, quoteSnapshot: true }
  });
  if (!prior) return null;
  const snapshot = prior.quoteSnapshot;
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    Array.isArray(snapshot) ||
    snapshot.fingerprint !== quoteFingerprint(input)
  ) {
    throw new ConflictException("This request key is already in use.");
  }
  return { id: prior.id };
}

export async function submitPricingQuote(
  prisma: PrismaService,
  queue: OdooQueueService,
  dto: PublicServiceRequestDto,
  mail?: Pick<SystemMailer, "notify">
) {
  const result = publicPricingQuoteSchema.safeParse(
    Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined))
  );
  if (!result.success) throw new BadRequestException("Invalid pricing quote request.");
  const input = result.data;
  const submittedKey = `pricing-quote-${input.idempotencyKey}`;
  const idempotencyKey = submittedKey.toLowerCase();
  const previous = await replayQuote(prisma, submittedKey, input);
  if (previous) return previous;
  const { fullName, companyName, email, phone, country, pricingPlanId } = input;
  const fingerprint = quoteFingerprint(input);
  const save = () =>
    prisma.$transaction(
      async (tx) => {
        const alias = await lockIntake(tx, { idempotencyKey, fingerprint });
        if (alias?.formSubmission) return { id: alias.formSubmission.id };
        const replay = await replayQuote(tx, idempotencyKey, input);
        if (replay) return replay;
        const { snapshot, message, requestTypeId } = await prepareQuote(tx, input);
        const dedupeHash = intakeHash("quote", input, [
          pricingPlanId,
          requestTypeId,
          fullName,
          companyName,
          country,
          input.teamSize,
          [...(input.pricingModuleIds ?? [])].sort(),
          input.message?.trim() ?? ""
        ]);
        const repeat = await repeatedForm(tx, { idempotencyKey, fingerprint, dedupeHash });
        if (repeat) return { id: repeat.id };
        const delivery = await captureDelivery(tx, "pricing_quote");
        const submission = await tx.formSubmission.create({
          data: {
            fullName,
            companyName,
            email,
            phone,
            country,
            pricingPlanId,
            idempotencyKey,
            dedupeHash,
            requestTypeId,
            quoteSnapshot: snapshot,
            quoteStatus: "NEW",
            message
          },
          select: { id: true }
        });
        const log = await tx.odooSyncLog.create({
          data: {
            formSubmissionId: submission.id,
            idempotencyKey,
            ...delivery,
            status: "PENDING",
            payloadSnapshot: {
              requestTypeId,
              pricingPlanId,
              teamSize: input.teamSize,
              moduleIds: input.pricingModuleIds ?? []
            }
          },
          select: { id: true, version: true }
        });
        return { id: submission.id, syncLogId: log.id, version: log.version, delivery };
      },
      { isolationLevel: "ReadCommitted" }
    );
  let saved;
  try {
    saved = await save();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      const duplicate = await replayQuote(prisma, idempotencyKey, input);
      if (duplicate) return duplicate;
    }
    throw error;
  }
  if (!("delivery" in saved)) return { id: saved.id };
  mail?.notify("QUOTE");
  if (saved.delivery.simulation || saved.delivery.liveBinding) {
    const result = await queue.enqueueSyncJob({
      formSubmissionId: saved.id,
      idempotencyKey,
      targetObject: saved.delivery.targetObject,
      version: saved.version,
      syncLogId: saved.syncLogId
    });
    if (!result?.queued) mail?.notify("INTEGRATION");
  }
  return { id: saved.id };
}
