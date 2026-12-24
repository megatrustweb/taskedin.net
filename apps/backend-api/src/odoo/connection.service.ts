import { ConflictException, Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { IntegrationProfile } from "@taskedin/database/client";
import { approvedTarget } from "@taskedin/database/odoo-connection";
import { profileKeyReady, sealProfile } from "@taskedin/database/profile-encryption";
import {
  allowedOdooOrigins,
  odooLiveEnabled,
  odooMappingSchema,
  knownLeadFields,
  type OdooCredentials,
  type ConnectionView
} from "@taskedin/shared-types-validation";
import { z } from "zod";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { MfaService } from "../system-security/mfa.service.js";
import { probeConnection, requiredFields } from "./connection-probe.js";

import {
  common,
  edit,
  check,
  activation,
  stale,
  invalid,
  where,
  decode,
  merge
} from "./connection-input.js";

@Injectable()
export class ConnectionService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}
  async view(manage: boolean, canActivate = false): Promise<ConnectionView> {
    const row = await this.db.integrationProfile.findUniqueOrThrow({ where });
    let config: OdooCredentials | undefined;
    let locked = false;
    try {
      if (manage) config = decode(row);
    } catch {
      locked = true;
    }
    const origins = manage ? allowedOdooOrigins(process.env) : [];
    if (
      config?.adminOrigin &&
      approvedTarget(config, process.env) &&
      !origins.includes(config.origin)
    )
      origins.push(config.origin);
    const checkCode = ([
      "READY",
      "DENIED",
      "FIELDS",
      "AUTH",
      "RESPONSE",
      "UNAVAILABLE",
      "RENEW"
    ].find((x) => x === row.checkCode) ?? null) as ConnectionView["checkCode"];
    return {
      version: row.version,
      keyReady: profileKeyReady(),
      liveAllowed: odooLiveEnabled(process.env),
      active: row.active,
      configured: Boolean(row.sealed),
      rotating: row.rotating,
      locked,
      customOriginAllowed: manage && canActivate && process.env.ODOO_ADMIN_HOSTS_ENABLED === "true",
      origins,
      origin: config?.origin,
      login: config?.login,
      database: config?.database,
      hasTokens: !!config?.accessToken,
      hasLogin: !!config?.login,
      checkedAt: row.checkedAt?.toISOString() ?? null,
      checkCode,
      fields: knownLeadFields.filter((k) => row.fields.includes(k))
    };
  }
  private async snapshot(actorId: string, { version, proof }: z.infer<typeof check>) {
    await this.mfa.stepUp(actorId, proof);
    const row = await this.db.integrationProfile.findUniqueOrThrow({ where });
    if (row.version !== version) throw stale();
    return row;
  }
  private async write(
    row: IntegrationProfile,
    actorId: string,
    action: string,
    data: Partial<
      Pick<
        IntegrationProfile,
        "checkedAt" | "fields" | "checkCode" | "active" | "binding" | "rotating"
      >
    >,
    config: OdooCredentials | null,
    policyVersion?: number
  ) {
    const version = row.version + 1;
    const sealed = config ? sealProfile("odoo", version, config) : null;
    await this.db.$transaction(async (tx) => {
      if (policyVersion !== undefined) {
        const policy = await tx.odooSettings.updateMany({
          where: { id: "odoo", version: policyVersion },
          data: { version: policyVersion }
        });
        if (policy.count !== 1) throw stale();
      }
      const result = await tx.integrationProfile.updateMany({
        where: { ...where, version: row.version, rotating: row.rotating },
        data: { ...data, sealed, version }
      });
      if (result.count !== 1) throw stale();
      await this.audit.write(
        {
          entityType: "IntegrationProfile",
          entityId: "odoo",
          actorId,
          action,
          metadata: {
            expectedVersion: row.version,
            finalVersion: version,
            changedFields: Object.keys(data)
          }
        },
        tx
      );
    });
  }
  async save(body: unknown, actorId: string, canActivate = false) {
    const parsed = edit.safeParse(body);
    if (!parsed.success) throw invalid();
    const row = await this.snapshot(actorId, parsed.data);
    if (row.active) throw new ConflictException("Pause before updating credentials.");
    if (parsed.data.connection && !profileKeyReady())
      throw new ServiceUnavailableException("Connection key required.");
    const config = merge(row, parsed.data, canActivate);
    await this.write(
      row,
      actorId,
      "odoo.connection_updated",
      {
        active: false,
        fields: [],
        rotating: false,
        checkedAt: null,
        checkCode: null,
        binding: config ? randomUUID() : null
      },
      config
    );
  }
  async test(body: unknown, actorId: string, canLogin: boolean) {
    const parsed = check.safeParse(body);
    if (!parsed.success || (parsed.data.login && !canLogin)) throw invalid();
    const row = await this.snapshot(actorId, parsed.data);
    const config = decode(row);
    if (!config || row.rotating || row.active) throw new ConflictException("Pause before testing.");
    const settings = await this.db.odooSettings.findUniqueOrThrow({ where });
    if (parsed.data.login ? !config.login : !config.accessToken) throw invalid();
    const result = await probeConnection(
      config,
      odooMappingSchema.parse(settings.mapping),
      parsed.data.login
    );
    await this.write(
      row,
      actorId,
      "odoo.connection_tested",
      {
        checkedAt: new Date(),
        checkCode: result.checkCode,
        fields: result.fields,
        ...(parsed.data.login && result.config.accessToken !== config.accessToken
          ? { binding: randomUUID() }
          : {})
      },
      result.config,
      settings.version
    );
  }
  async renew(body: unknown, actorId: string) {
    const input = z.strictObject(common).safeParse(body);
    if (!input.success) throw invalid();
    const row = await this.snapshot(actorId, input.data);
    const config = decode(row);
    if (row.active || row.rotating || !config?.refreshToken || !approvedTarget(config, process.env))
      throw invalid();
    const settings = await this.db.odooSettings.findUniqueOrThrow({ where });
    const mapping = odooMappingSchema.parse(settings.mapping);
    const claim = await this.db.integrationProfile.updateMany({
      where: { id: "odoo", version: row.version, active: false, rotating: false },
      data: { rotating: true }
    });
    if (!claim.count) throw stale();
    const result = await probeConnection(config, mapping, "refresh");
    const failed = result.config.refreshToken === config.refreshToken;
    await this.write(
      { ...row, rotating: true },
      actorId,
      "odoo.credentials_rotated",
      {
        checkedAt: new Date(),
        checkCode: failed ? "RENEW" : result.checkCode,
        fields: result.fields,
        rotating: failed
      },
      result.config
    );
  }
  async activate(body: unknown, actorId: string) {
    const parsed = activation.safeParse(body);
    if (!parsed.success) throw invalid();
    const { active } = parsed.data;
    const row = await this.snapshot(actorId, parsed.data);
    const settings = await this.db.odooSettings.findUniqueOrThrow({ where });
    if (!active) {
      // A lost key must never prevent an emergency stop.
      await this.db.$transaction(async (tx) => {
        let replacement = {};
        try {
          const old = decode(row);
          if (old)
            replacement = {
              sealed: sealProfile("odoo", row.version + 1, old),
              version: row.version + 1
            };
        } catch {
          /* Emergency pause never needs decryption. */
        }
        const changed = await tx.integrationProfile.updateMany({
          where: { ...where, version: row.version, active: true },
          data: { active: false, checkCode: null, checkedAt: null, ...replacement }
        });
        if (!changed.count) throw stale();
        await this.audit.write(
          {
            entityType: "IntegrationProfile",
            entityId: "odoo",
            actorId,
            action: "odoo.connection_activation",
            metadata: { changedFields: ["active"] }
          },
          tx
        );
      });
      return;
    }
    const config = decode(row);
    if (
      !odooLiveEnabled(process.env) ||
      !config?.accessToken ||
      !approvedTarget(config, process.env) ||
      !row.binding ||
      row.rotating ||
      row.active ||
      row.checkCode !== "READY" ||
      !row.checkedAt ||
      Date.now() - row.checkedAt.getTime() > 900000 ||
      settings.enabled ||
      !settings.routes.length ||
      !requiredFields(odooMappingSchema.parse(settings.mapping)).every((field) =>
        row.fields.includes(field)
      )
    )
      throw new ConflictException("Verify the connection and routing first.");
    await this.write(
      row,
      actorId,
      "odoo.connection_activation",
      { active: true },
      config,
      settings.version
    );
  }
}
