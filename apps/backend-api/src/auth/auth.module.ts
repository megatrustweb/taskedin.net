import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import type { JwtModuleOptions, JwtSignOptions } from "@nestjs/jwt";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { AuditModule } from "../audit/audit.module.js";
import { SystemSecurityModule } from "../system-security/system-security.module.js";
import { PasswordResetMailer } from "./password-reset-mailer.js";
import { SystemMailModule } from "../system-mail/system-mail.module.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { ProfileService } from "./profile.service.js";
import {
  LOGIN_PROTECTION_CONFIG,
  readLoginProtectionConfig,
  type LoginProtectionConfig
} from "./login-protection.config.js";
import { LoginProtectionService } from "./login-protection.service.js";
import { LOGIN_PROTECTION_STORE, type LoginProtectionStore } from "./login-protection.store.js";
import { MemoryLoginProtectionStore } from "./memory-login-protection.store.js";
import { RedisLoginProtectionStore } from "./redis-login-protection.store.js";
import { SecurityRedisClient } from "../common/redis/security-redis.client.js";
import { SecurityRedisModule } from "../common/redis/security-redis.module.js";
import {
  PasswordResetProtectionService,
  readPasswordResetProtectionConfig
} from "./password-reset-protection.service.js";
import {
  MemorySessionRevocationStore,
  RedisSessionRevocationStore,
  SessionRevocationStore
} from "./session-revocation.store.js";
import { TrustedAdminOriginGuard } from "./trusted-admin-origin.guard.js";

@Module({
  imports: [
    AuditModule,
    SystemSecurityModule,
    SystemMailModule,
    SecurityRedisModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: config.getOrThrow<string>("JWT_EXPIRES_IN") as JwtSignOptions["expiresIn"]
        }
      })
    })
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    ProfileService,
    LoginProtectionService,
    TrustedAdminOriginGuard,
    {
      provide: PasswordResetProtectionService,
      inject: [ConfigService, SecurityRedisClient],
      useFactory: (config: ConfigService, redis: SecurityRedisClient) => {
        const appEnvironment = config.get<string>("APP_ENV") ?? "development";
        if (redis.isConfigured) {
          return new PasswordResetProtectionService(
            readPasswordResetProtectionConfig(config),
            redis
          );
        }
        if (appEnvironment === "development" || appEnvironment === "test") {
          return new PasswordResetProtectionService(readPasswordResetProtectionConfig(config));
        }
        throw new Error("Shared password reset protection is required in deployed environments.");
      }
    },
    {
      provide: LOGIN_PROTECTION_CONFIG,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => readLoginProtectionConfig(config)
    },
    {
      provide: SessionRevocationStore,
      inject: [ConfigService, SecurityRedisClient],
      useFactory: (config: ConfigService, redis: SecurityRedisClient): SessionRevocationStore => {
        const appEnvironment = config.get<string>("APP_ENV") ?? "development";
        if (redis.isConfigured) {
          const prefix = config.get<string>("QUEUE_PREFIX")?.trim() || "taskedin";
          return new RedisSessionRevocationStore(redis, `${prefix}:session-revocation:v1`);
        }
        if (appEnvironment === "development" || appEnvironment === "test") {
          return new MemorySessionRevocationStore();
        }
        throw new Error("Shared session revocation storage is required in deployed environments.");
      }
    },
    {
      provide: LOGIN_PROTECTION_STORE,
      inject: [LOGIN_PROTECTION_CONFIG, SecurityRedisClient],
      useFactory: (
        config: LoginProtectionConfig,
        redis: SecurityRedisClient
      ): LoginProtectionStore => {
        if (config.redisUrl) return new RedisLoginProtectionStore(config, redis);
        if (config.appEnvironment === "development" || config.appEnvironment === "test") {
          return new MemoryLoginProtectionStore(config);
        }
        throw new Error("Shared login protection storage is required in deployed environments.");
      }
    },
    {
      provide: PasswordResetMailer,
      useExisting: SystemMailer
    }
  ],
  exports: [AuthService, JwtModule, SessionRevocationStore]
})
export class AuthModule {}
