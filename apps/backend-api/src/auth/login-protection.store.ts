export const LOGIN_PROTECTION_STORE = Symbol("LOGIN_PROTECTION_STORE");

export interface SourceAttemptInput {
  sourceLimit?: number;
  accountKey: string;
  nowMs: number;
  requestId: string;
  sourceKey: string;
}

export interface SourceAttemptResult {
  distinctAccounts: number;
  retryAfterMs: number;
  sourceThresholdCrossed: boolean;
  sprayThresholdCrossed: boolean;
}

export interface AccountAttemptInput {
  accountFailuresPerStage?: number;
  accountKey: string;
  nowMs: number;
}

export interface AccountFailureResult {
  attemptsRemaining: number;
  escalationStage: number;
  retryAfterMs: number;
  thresholdCrossed: boolean;
}

export interface LoginProtectionStore {
  consumeSource(input: SourceAttemptInput): Promise<SourceAttemptResult>;
  readAccountBlock(input: AccountAttemptInput): Promise<{ retryAfterMs: number }>;
  recordAccountFailure(input: AccountAttemptInput): Promise<AccountFailureResult>;
  clearAccountFailures(accountKey: string): Promise<void>;
}

export class LoginProtectionStoreUnavailableError extends Error {
  constructor() {
    super("Login protection storage is unavailable.");
    this.name = "LoginProtectionStoreUnavailableError";
  }
}
