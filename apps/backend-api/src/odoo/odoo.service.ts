import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  integrationProof,
  odooLiveEnabled,
  odooSettingsInputSchema
} from "@taskedin/shared-types-validation";
import { MfaService } from "../system-security/mfa.service.js";
import { requiredFields } from "./connection-probe.js";
import { z } from "zod";
import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { retryAllowed } from "./odoo-log-query.js";
import { currentPolicy, unavailable } from "./odoo-policy.js";
import { OdooQueueService } from "./odoo-queue.service.js";

const retrySchema = z.strictObject({ version: z.number().int().positive().max(2147483646) });
function conflict() {
  return new ConflictException({
    code: "ODOO_VERSION_CONFLICT",
    message: "Refresh before making another change."
  });
}

@Injectable()
export class OdooService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OdooQueueService) private readonly queue: OdooQueueService,
    @Inject(MfaService) private readonly mfa?: MfaService
  ) {}

  async configure(body: unknown, actorId: string) {
    const live = odooLiveEnabled(process.env);
    if (live) {
      const input = z
        .strictObject({ ...odooSettingsInputSchema.shape, proof: integrationProof })
        .safeParse(body);
      if (!input.success || !this.mfa) throw new BadRequestException("Verification required.");
      const { proof, ...policy } = input.data;
      await this.mfa.stepUp(actorId, proof);
      body = policy;
    }
    const result = odooSettingsInputSchema.safeParse(body);
    if (!result.success) throw new BadRequestException("Invalid Odoo settings.");
    const { version, ...data } = result.data;
    return this.db.$transaction(async (tx) => {
      const previous = await currentPolicy(tx);
      if (previous.version !== version) throw conflict();
      if (data.enabled && previous.mode !== "SIMULATION") throw unavailable();
      if (
        data.popupCampaignIds?.length &&
        (await tx.popupCampaign.count({
          where: { kind: "CONTACT_FORM", id: { in: data.popupCampaignIds } }
        })) !== data.popupCampaignIds.length
      )
        throw new BadRequestException("Check the selected campaigns.");
      const changed = await tx.odooSettings.updateMany({
        where: { id: "odoo", version },
        data: { ...data, version: { increment: 1 } }
      });
      if (changed.count !== 1) throw conflict();
      if (live) {
        const profile = await tx.integrationProfile.findUniqueOrThrow({ where: { id: "odoo" } });
        if (
          profile.active &&
          (!data.routes.length ||
            !requiredFields(data.mapping).every((k) => profile.fields.includes(k)))
        )
          throw new BadRequestException({
            code: "ODOO_MAPPING_INCOMPATIBLE",
            message: "Check the active routes and available fields."
          });
      }
      const changedFields = (Object.keys(data) as (keyof typeof data)[]).filter(
        (key) => JSON.stringify(previous[key]) !== JSON.stringify(data[key])
      );
      await this.audit.write(
        {
          actorId,
          action: "odoo.settings_updated",
          entityType: "OdooSettings",
          entityId: "odoo",
          metadata: { expectedVersion: version, finalVersion: version + 1, changedFields }
        },
        tx
      );
      return currentPolicy(tx);
    });
  }

  async simulate(body: unknown, actorId: string) {
    if (body !== undefined && !z.strictObject({}).safeParse(body).success) {
      throw new BadRequestException("No customer data is accepted.");
    }
    const idempotencyKey = randomUUID();
    const log = await this.db.$transaction(async (tx) => {
      const policy = await currentPolicy(tx);
      const routeKey = policy.routes[0];
      if (!routeKey || !policy.enabled || policy.mode !== "SIMULATION") throw unavailable();
      const request = await tx.formSubmission.create({
        data: {
          idempotencyKey,
          odooTest: true,
          fullName: "Simulation User",
          companyName: "Example",
          email: "simulation@example.invalid",
          country: "EG",
          city: "Cairo",
          phone: "+12025550123",
          message: "طلب تجريبي من لوحة الإدارة — simulated CRM inquiry"
        },
        select: { id: true }
      });
      const created = await tx.odooSyncLog.create({
        data: {
          formSubmissionId: request.id,
          idempotencyKey,
          simulation: true,
          targetObject: "CRM_LEAD",
          routeKey,
          mapping: policy.mapping,
          retryAt: new Date()
        },
        select: { id: true, version: true, targetObject: true, formSubmissionId: true }
      });
      await this.audit.write(
        {
          actorId,
          action: "odoo.simulation_requested",
          entityType: "OdooSyncLog",
          entityId: created.id,
          metadata: { finalVersion: created.version }
        },
        tx
      );
      return created;
    });
    const { id, ...identity } = log;
    const { queued } = await this.queue.enqueueSyncJob({
      ...identity,
      syncLogId: id,
      idempotencyKey,
      requestedBy: actorId
    });
    return { queued, logId: id };
  }

  async retry(id: string, body: unknown, actorId: string) {
    const parsed = retrySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("A record version is required.");
    const { version } = parsed.data;
    const payload = await this.db.$transaction(async (tx) => {
      const log = await tx.odooSyncLog.findUnique({
        where: { id },
        select: {
          version: true,
          status: true,
          leaseUntil: true,
          routeKey: true,
          needsReview: true,
          simulation: true,
          liveBinding: true,
          externalRecordId: true,
          formSubmissionId: true,
          formSubmission: { select: { odooTest: true } },
          popupLeadSubmissionId: true,
          popupLeadSubmission: { select: { popupCampaignId: true } },
          targetObject: true,
          idempotencyKey: true
        }
      });
      if (!log) throw new NotFoundException();
      if (log.version !== version) throw conflict();
      if (!retryAllowed(log, await currentPolicy(tx))) {
        throw new ConflictException({
          code: "ODOO_RETRY_UNAVAILABLE",
          message: "This operation cannot be retried."
        });
      }
      const update = await tx.odooSyncLog.updateMany({
        where: {
          id,
          version,
          status: "FAILED",
          externalRecordId: null,
          simulation: log.simulation,
          liveBinding: log.liveBinding,
          needsReview: false,
          leaseUntil: null
        },
        data: { version: { increment: 1 }, retryAt: new Date(), status: "PENDING", lastError: null }
      });
      if (update.count !== 1) throw conflict();
      const source = {
        odooSyncStatus: "FAILED" as const,
        idempotencyKey: log.popupLeadSubmissionId
          ? log.idempotencyKey.replace(/^popup-lead-/, "")
          : log.idempotencyKey
      };
      const data = { odooSyncStatus: "PENDING" as const };
      const request = log.popupLeadSubmissionId
        ? await tx.popupLeadSubmission.updateMany({
            where: { ...source, id: log.popupLeadSubmissionId },
            data
          })
        : await tx.formSubmission.updateMany({
            where: { ...source, id: log.formSubmissionId ?? "" },
            data
          });
      if (request.count !== 1) throw conflict();
      await this.audit.write(
        {
          actorId,
          action: "odoo.retry_requested",
          entityType: "OdooSyncLog",
          entityId: id,
          metadata: { expectedVersion: version, finalVersion: version + 1 }
        },
        tx
      );
      return {
        syncLogId: id,
        formSubmissionId: log.formSubmissionId,
        ...(log.popupLeadSubmissionId && { popupLeadSubmissionId: log.popupLeadSubmissionId }),
        targetObject: log.targetObject,
        version: version + 1,
        idempotencyKey: log.idempotencyKey,
        requestedBy: actorId
      };
    });
    return this.queue.enqueueSyncJob(payload);
  }
}
