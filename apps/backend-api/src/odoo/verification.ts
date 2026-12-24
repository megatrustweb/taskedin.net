import {
  Body,
  Controller,
  Header,
  Inject,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { approvedTarget, connectionStore, odooTransport } from "@taskedin/database/odoo-connection";
import {
  createOdooService,
  odooDeliveryPayload,
  odooDeliverySelect,
  verifyOdooLead,
  type OdooSyncResult
} from "@taskedin/odoo";
import { odooLiveEnabled, isOdooErrorCode } from "@taskedin/shared-types-validation";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { MfaService } from "../system-security/mfa.service.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { common, decode, invalid, stale, where } from "./connection-input.js";
import { canVerify, logDetail } from "./odoo-log-query.js";
import { currentPolicy } from "./odoo-policy.js";
import { requiredFields } from "./connection-probe.js";

const check = z.strictObject(common);
const trial = check.extend({ requestId: z.uuidv4() });
const select = {
  ...odooDeliverySelect,
  id: true,
  version: true,
  liveBinding: true,
  externalRecordId: true,
  status: true,
  needsReview: true,
  simulation: true,
  leaseUntil: true,
  targetObject: true
} as const;

@Injectable()
export class VerificationService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  private async profile(expectedVersion?: number) {
    const row = await this.db.integrationProfile.findUniqueOrThrow({ where });
    if (expectedVersion !== undefined && row.version !== expectedVersion) throw stale();
    const config = decode(row);
    if (
      !odooLiveEnabled(process.env) ||
      row.rotating ||
      !row.binding ||
      !config?.accessToken ||
      !approvedTarget(config, process.env)
    )
      throw stale();
    const transport = odooTransport(config);
    return {
      row,
      binding: row.binding,
      connection: {
        trustedOrigin: config.origin,
        database: config.database,
        tokens: connectionStore(this.db, row.binding, process.env, row.active),
        transport: (req: Request) => transport(req)
      }
    };
  }

  async trial(body: unknown, actorId: string) {
    const parsed = trial.safeParse(body);
    if (!parsed.success) throw invalid();
    const { requestId, version, proof } = parsed.data;
    await this.mfa.stepUp(actorId, proof);
    const idempotencyKey = "trial-" + actorId + "-" + requestId.toLowerCase();
    const receipt = () =>
      this.db.odooSyncLog.findUnique({ where: { idempotencyKey }, select: { id: true } });
    const prior = await receipt();
    if (prior) return logDetail(this.db, prior.id);
    const { row, binding, connection } = await this.profile(version);
    if (
      row.active ||
      row.checkCode !== "READY" ||
      !row.checkedAt ||
      Date.now() - row.checkedAt.getTime() > 900000
    )
      throw stale();

    // Commit a review-only receipt before any network I/O. Even a process crash
    // must leave nothing eligible for background dispatch or another create.
    const log = await this.db
      .$transaction(async (tx) => {
        const policy = await currentPolicy(tx);
        if (
          policy.checkBinding !== binding ||
          !requiredFields(policy.mapping).every((k) => row.fields.includes(k))
        )
          throw stale();
        const claim = await tx.integrationProfile.updateMany({
          where: { ...where, version, binding, active: false, rotating: false },
          data: { active: false }
        });
        if (claim.count !== 1) throw stale();
        const request = await tx.formSubmission.create({
          data: {
            idempotencyKey,
            odooTest: true,
            odooSyncStatus: "FAILED",
            fullName: "Taskedin QA",
            email: "odoo-test@example.invalid",
            phone: "+12025550123",
            country: "EG",
            city: "Cairo",
            companyName: "Example QA",
            message: "Synthetic integration test. No follow-up requested."
          },
          select: { id: true }
        });
        const created = await tx.odooSyncLog.create({
          data: {
            idempotencyKey,
            formSubmissionId: request.id,
            routeKey: "sales_inquiry",
            mapping: policy.mapping,
            liveBinding: binding,
            targetObject: "CRM_LEAD",
            status: "FAILED",
            needsReview: true,
            attemptCount: 1,
            lastError: "ODOO_OUTCOME_UNKNOWN",
            leaseUntil: new Date(Date.now() + 30000)
          },
          select
        });
        await this.audit.write(
          {
            actorId,
            entityType: "OdooSyncLog",
            entityId: created.id,
            action: "odoo.trial.started",
            metadata: { finalVersion: created.version }
          },
          tx
        );
        return created;
      })
      .catch((error: unknown) => {
        if ((error as { code?: string })?.code === "P2002") return null;
        throw error;
      });
    if (!log) {
      const existing = await receipt();
      if (!existing) throw stale();
      return logDetail(this.db, existing.id);
    }
    const payload = odooDeliveryPayload(log);
    if (!payload) throw invalid();
    const result = await createOdooService(connection).syncServiceRequest(payload);
    return this.complete(log, result, actorId, true);
  }

  async verify(id: string, body: unknown, actorId: string) {
    const parsed = check.safeParse(body);
    if (!parsed.success) throw invalid();
    await this.mfa.stepUp(actorId, parsed.data.proof);
    const { binding, connection } = await this.profile();
    const log = await this.db.odooSyncLog.findUnique({ where: { id }, select });
    if (!log) throw new NotFoundException();
    if (log.version !== parsed.data.version || !canVerify(log, binding)) throw stale();
    const payload = odooDeliveryPayload(log);
    if (!payload) throw invalid();
    const result = await verifyOdooLead(connection, payload, log.externalRecordId);
    return this.complete(log, result, actorId, false);
  }

  private async complete(
    log: {
      id: string;
      version: number;
      liveBinding: string | null;
      formSubmissionId: string | null;
      popupLeadSubmissionId: string | null;
      externalRecordId: string | null;
    },
    result: OdooSyncResult,
    actorId: string,
    isTrial: boolean
  ) {
    const { id, version, liveBinding } = log;
    const ok = result.status === "success" && !!result.externalRecordId;
    const status = ok ? ("SUCCESS" as const) : ("FAILED" as const);
    const needsReview =
      !ok &&
      (!isTrial ||
        !!result.uncertain ||
        !!result.externalRecordId ||
        result.message === "ODOO_CONFLICT");
    const errorCode = ok
      ? null
      : isOdooErrorCode(result.message)
        ? result.message
        : "ODOO_VERIFICATION_FAILED";
    await this.db.$transaction(async (tx) => {
      const changed = await tx.odooSyncLog.updateMany({
        where: { id, version, liveBinding },
        data: {
          status,
          needsReview,
          retryAt: null,
          leaseUntil: null,
          version: { increment: 1 },
          verifiedAt: ok ? new Date() : null,
          externalRecordId: log.externalRecordId ?? result.externalRecordId ?? null,
          lastError: errorCode
        }
      });
      if (changed.count !== 1) throw stale();
      const data = { odooSyncStatus: status };
      if (log.formSubmissionId)
        await tx.formSubmission.update({ where: { id: log.formSubmissionId }, data });
      else if (log.popupLeadSubmissionId)
        await tx.popupLeadSubmission.update({ where: { id: log.popupLeadSubmissionId }, data });
      else throw stale();
      await this.audit.write(
        {
          actorId,
          entityType: "OdooSyncLog",
          entityId: id,
          action: isTrial ? "odoo.trial.completed" : "odoo.log.verified",
          metadata: {
            expectedVersion: version,
            finalVersion: version + 1,
            toStatus: status,
            needsReview,
            errorCode
          }
        },
        tx
      );
    });
    return logDetail(this.db, id);
  }
}

@ApiTags("odoo")
@ApiBearerAuth()
@Controller("odoo")
export class VerificationController {
  constructor(@Inject(VerificationService) private readonly service: VerificationService) {}
  @Post("connection/trial")
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("odoo.read", "odoo.connection.test", "odoo.activate")
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  trial(@Body() body: unknown, @CurrentStaff() staff: AuthenticatedStaff) {
    return this.service.trial(body, staff.id);
  }

  @Post("sync-logs/:id/verify")
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("odoo.read", "odoo.connection.test")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  verify(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentStaff() staff: AuthenticatedStaff
  ) {
    return this.service.verify(id, body, staff.id);
  }
}
