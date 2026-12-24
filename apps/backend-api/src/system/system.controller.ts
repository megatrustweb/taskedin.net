import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  BadRequestException
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import { MEDIA_STORAGE, type MediaStorage } from "@taskedin/media";
import { z } from "zod";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { SecurityRedisClient } from "../common/redis/security-redis.client.js";
import { PrismaService } from "../database/prisma.service.js";
import { OdooService } from "../odoo/odoo.service.js";
import { MediaService } from "../media/media.service.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { backupStatus } from "./backup-status.js";
import { operationalLogs, jobs, workers, siteProbe } from "./operations.js";
import { inspectMedia, storageReport } from "./storage-report.js";
import { UploadPolicyService } from "./upload-policy.js";

@ApiTags("system")
@ApiBearerAuth()
@Controller("system")
export class SystemController {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(SecurityRedisClient) private readonly redis: SecurityRedisClient,
    @Inject(MEDIA_STORAGE) private readonly storage: MediaStorage,
    @Inject(UploadPolicyService) private readonly policy: UploadPolicyService,
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(SystemMailer) private readonly mailer: SystemMailer,
    @Inject(OdooService) private readonly odoo: OdooService
  ) {}

  @Get("overview")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read")
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  async overview(@CurrentStaff() actor: AuthenticatedStaff) {
    const now = new Date();
    const deployed = ["production", "staging"].includes(this.config.getOrThrow<string>("APP_ENV"));
    const [database, redis, storage, worker, delivery, errors, backup, website, admin] =
      await Promise.all([
        this.db.$queryRaw`SELECT 1`.then(
          () => "ready",
          () => "unavailable"
        ),
        this.redis.isConfigured
          ? this.redis.evaluate("return 1", [], []).then(
              () => "ready",
              () => "unavailable"
            )
          : "disabled",
        this.storage.probe?.().then(
          () => "ready",
          () => "unavailable"
        ) ?? "unknown",
        workers(),
        this.mailer.status(),
        actor.permissions.includes("system.logs.read")
          ? this.db.systemOperation.count({
              where: { severity: "ERROR", createdAt: { gte: new Date(Date.now() - 86400000) } }
            })
          : null,
        actor.permissions.includes("system.backups.read") ? backupStatus() : null,
        siteProbe("public", deployed),
        siteProbe("admin", deployed)
      ]);
    const mail =
      delivery.mode === "disabled" || !delivery.policy.enabled
        ? "disabled"
        : delivery.mode === "capture"
          ? "capture"
          : "configured";
    const checks = {
      website,
      admin,
      api: "ready",
      database,
      redis,
      storage,
      worker,
      mail,
      ...(backup ? { backup: backup.state } : {})
    };
    const failures = Object.entries(checks).filter(([, state]) =>
      ["unavailable", "offline", "incomplete", "overdue", "stale", "corrupt"].includes(state)
    );
    if (failures.length)
      await this.db.systemOperation
        .createMany({
          data: failures.map(([service, state]) => ({
            operation: "CHECK " + service + " (" + state + ")",
            service,
            severity: "ERROR",
            elapsedMs: Date.now() - now.getTime(),
            status: 503
          }))
        })
        .catch(() => undefined);
    return {
      now,
      environment: this.config.get<string>("APP_ENV"),
      uptime: Math.floor(process.uptime()),
      memory: process.memoryUsage().rss,
      version: process.env.npm_package_version ?? null,
      errors,
      checks
    };
  }

  @Get("logs")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read", "system.logs.read")
  logs(@Query() query: unknown) {
    return operationalLogs(this.db, query);
  }

  @Get("jobs")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read")
  jobList(@CurrentStaff() actor: AuthenticatedStaff) {
    return jobs(this.db, actor);
  }

  @Post("jobs/:id/retry")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.read", "system.jobs.retry", "odoo.read", "odoo.retry")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  retry(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.odoo.retry(id, body, actor.id);
  }

  @Get("backups")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read", "system.backups.read")
  backups() {
    return backupStatus();
  }

  @Get("file-uploads")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read")
  async uploads() {
    const [policy, report] = await Promise.all([
      this.policy.read(),
      storageReport(this.db, this.storage, this.config.getOrThrow("STORAGE_PROVIDER"))
    ]);
    return { ...policy, ...report };
  }

  @Get("file-uploads/inventory")
  @Header("Cache-Control", "private, no-store")
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @RequirePermissions("system.read", "media.read")
  inventory(@Query() query: unknown) {
    const parsed = z.strictObject({ after: z.uuid().optional() }).safeParse(query);
    if (!parsed.success) throw new BadRequestException("Invalid page.");
    return inspectMedia(this.db, this.storage, parsed.data.after);
  }

  @Get("file-uploads/usage/:id")
  @Header("Cache-Control", "private, no-store")
  @RequirePermissions("system.read", "media.read")
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async usage(@Param("id", ParseUUIDPipe) id: string) {
    const { totalItems } = await this.media.usages(id);
    return { count: totalItems };
  }

  @Patch("file-uploads")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.read", "system.uploads.write")
  save(@Body() body: unknown, @CurrentStaff() actor: AuthenticatedStaff) {
    return this.policy.save(body, actor.id);
  }
}
