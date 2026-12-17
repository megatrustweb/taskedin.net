import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import { SecurityPolicy } from "../system-security/security-policy.js";
import { LOGIN_PROTECTION_CONFIG, type LoginProtectionConfig } from "./login-protection.config.js";
import {
  AuthLoginProtectionUnavailableException,
  AuthLoginRateLimitException
} from "./login-protection.exception.js";
import { loginAccountKey, loginSourceKey } from "./login-protection.identity.js";
import {
  LOGIN_PROTECTION_STORE,
  LoginProtectionStoreUnavailableError,
  type LoginProtectionStore
} from "./login-protection.store.js";

export interface LoginAttemptContext {
  accountFailuresPerStage?: number;
  accountKey: string;
  sourceKey: string;
}

@Injectable()
export class LoginProtectionService {
  private readonly logger = new Logger(LoginProtectionService.name);

  constructor(
    @Inject(LOGIN_PROTECTION_STORE) private readonly store: LoginProtectionStore,
    @Inject(LOGIN_PROTECTION_CONFIG) private readonly config: LoginProtectionConfig,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SecurityPolicy) private readonly security?: SecurityPolicy
  ) {}

  async beforeAttempt(input: { email: string; source: string }): Promise<LoginAttemptContext> {
    const policy = await this.security?.read();
    const sourceLimit = policy?.sourceAttempts ?? this.config.sourceLimit;
    const context = {
      accountKey: loginAccountKey(this.config.hmacSecret, input.email),
      sourceKey: loginSourceKey(this.config.hmacSecret, input.source)
    };
    const source = await this.storage(() =>
      this.store.consumeSource({
        ...context,
        nowMs: Date.now(),
        requestId: randomUUID(),
        sourceLimit
      })
    );
    if (source.sprayThresholdCrossed) {
      await this.monitor({
        action: "auth.login_spray_detected",
        entityId: context.sourceKey,
        metadata: {
          distinctAccounts: source.distinctAccounts,
          windowSeconds: this.config.sprayWindowMs / 1000
        }
      });
    }
    if (source.sourceThresholdCrossed) {
      await this.monitor({
        action: "auth.login_source_limited",
        entityId: context.sourceKey,
        metadata: {
          blockSeconds: this.config.sourceBlockMs / 1000,
          limit: sourceLimit,
          windowSeconds: this.config.sourceWindowMs / 1000
        }
      });
    }
    const account = await this.storage(() =>
      this.store.readAccountBlock({ accountKey: context.accountKey, nowMs: Date.now() })
    );
    const retryAfterMs = Math.max(source.retryAfterMs, account.retryAfterMs);
    if (retryAfterMs > 0) throw new AuthLoginRateLimitException(retryAfterMs);
    return policy?.accountAttempts
      ? { ...context, accountFailuresPerStage: policy.accountAttempts }
      : context;
  }

  async failed(context: LoginAttemptContext): Promise<{ attemptsRemaining: number }> {
    const failure = await this.storage(() =>
      this.store.recordAccountFailure({
        accountKey: context.accountKey,
        nowMs: Date.now(),
        accountFailuresPerStage: context.accountFailuresPerStage
      })
    );
    if (failure.thresholdCrossed) {
      await this.monitor({
        action: "auth.login_account_limited",
        entityId: context.accountKey,
        metadata: {
          escalationStage: failure.escalationStage,
          failuresPerStage: context.accountFailuresPerStage ?? this.config.accountFailuresPerStage,
          retryAfterSeconds: Math.ceil(failure.retryAfterMs / 1000)
        }
      });
    }
    if (failure.retryAfterMs > 0) {
      throw new AuthLoginRateLimitException(failure.retryAfterMs);
    }
    return { attemptsRemaining: failure.attemptsRemaining };
  }

  async succeeded(context: LoginAttemptContext): Promise<void> {
    await this.storage(() => this.store.clearAccountFailures(context.accountKey));
  }

  private async storage<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof LoginProtectionStoreUnavailableError) {
        throw new AuthLoginProtectionUnavailableException();
      }
      throw error;
    }
  }

  private async monitor(input: {
    action: string;
    entityId: string;
    metadata: Record<string, number>;
  }): Promise<void> {
    try {
      await this.audit.write({
        action: input.action,
        entityId: input.entityId,
        entityType: "AuthenticationBoundary",
        metadata: input.metadata
      });
    } catch {
      this.logger.warn({ action: input.action, code: "auth.login_protection_audit_failed" });
    }
  }
}
