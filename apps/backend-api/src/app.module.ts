import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { envSchema, loadConfig } from "./config/env.config.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { SystemModule } from "./system/system.module.js";
import { SystemSecurityModule } from "./system-security/system-security.module.js";
import { SystemMailModule } from "./system-mail/system-mail.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { StaffModule } from "./staff/staff.module.js";
import { RolesModule } from "./roles/roles.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { SettingsModule } from "./settings/settings.module.js";
import { CmsModule } from "./cms/cms.module.js";
import { MediaModule } from "./media/media.module.js";
import { FormsModule } from "./forms/forms.module.js";
import { OdooModule } from "./odoo/odoo.module.js";
import { NavigationModule } from "./navigation/navigation.module.js";
import { FooterModule } from "./footer/footer.module.js";
import { ContentModule } from "./content/content.module.js";
import { PublicModule } from "./public/public.module.js";
import { DashboardModule } from "./dashboard/dashboard.module.js";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard.js";
import { PermissionsGuard } from "./common/guards/permissions.guard.js";
import { AppDownloadModule } from "./app-download/app-download.module.js";
import { PopupLeadsModule } from "./popup-leads/popup-leads.module.js";
import { ServerTimingInterceptor } from "./common/interceptors/server-timing.interceptor.js";
import { PublicReadCacheModule } from "./common/cache/public-read-cache.module.js";
import { PublicContentInvalidationInterceptor } from "./common/cache/public-content-invalidation.interceptor.js";
import { RedisThrottlerStorage } from "./common/rate-limit/redis-throttler.storage.js";
import { SecurityRedisClient } from "./common/redis/security-redis.client.js";
import { SecurityRedisModule } from "./common/redis/security-redis.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => envSchema.parse(config),
      load: [loadConfig]
    }),
    SecurityRedisModule,
    ThrottlerModule.forRootAsync({
      imports: [SecurityRedisModule],
      inject: [ConfigService, SecurityRedisClient],
      useFactory: (config: ConfigService, redis: SecurityRedisClient) => {
        const appEnvironment = config.get<string>("APP_ENV") ?? "development";
        if (!redis.isConfigured && appEnvironment !== "development" && appEnvironment !== "test") {
          throw new Error("Shared API throttling storage is required in deployed environments.");
        }
        const keyPrefix = config.get<string>("QUEUE_PREFIX")?.trim() || "taskedin";
        return {
          storage: redis.isConfigured
            ? new RedisThrottlerStorage(redis, `${keyPrefix}:rate-limit:v1`)
            : undefined,
          throttlers: [
            {
              ttl: Number(config.get("RATE_LIMIT_TTL") ?? 60) * 1000,
              limit: Number(config.get("RATE_LIMIT_LIMIT") ?? 100)
            }
          ]
        };
      }
    }),
    DatabaseModule,
    PublicReadCacheModule,
    AuditModule,
    HealthModule,
    SystemModule,
    SystemSecurityModule,
    SystemMailModule,
    AuthModule,
    StaffModule,
    RolesModule,
    SettingsModule,
    CmsModule,
    MediaModule,
    FormsModule,
    OdooModule,
    NavigationModule,
    FooterModule,
    ContentModule,
    DashboardModule,
    PublicModule,
    PopupLeadsModule,
    AppDownloadModule
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ServerTimingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: PublicContentInvalidationInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard }
  ]
})
export class AppModule {}
