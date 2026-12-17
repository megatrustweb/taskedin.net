import type { LoginProtectionConfig } from "./login-protection.config.js";
import type {
  AccountAttemptInput,
  AccountFailureResult,
  LoginProtectionStore,
  SourceAttemptInput,
  SourceAttemptResult
} from "./login-protection.store.js";

interface AccountState {
  blockedUntil: number;
  escalationStage: number;
  failures: number;
  lastFailureAt: number;
}

interface SprayState {
  accounts: Map<string, number>;
  announcedUntil: number;
}

export class MemoryLoginProtectionStore implements LoginProtectionStore {
  private readonly accountStates = new Map<string, AccountState>();
  private readonly sourceBlocks = new Map<string, number>();
  private readonly sourceRequests = new Map<string, number[]>();
  private readonly sprayStates = new Map<string, SprayState>();

  constructor(private readonly config: LoginProtectionConfig) {}

  async consumeSource(input: SourceAttemptInput): Promise<SourceAttemptResult> {
    const blockedUntil = this.sourceBlocks.get(input.sourceKey) ?? 0;
    if (blockedUntil > input.nowMs) {
      return {
        distinctAccounts: this.currentDistinctAccounts(input.sourceKey, input.nowMs),
        retryAfterMs: blockedUntil - input.nowMs,
        sourceThresholdCrossed: false,
        sprayThresholdCrossed: false
      };
    }
    if (blockedUntil > 0) this.sourceBlocks.delete(input.sourceKey);

    const lowerBound = input.nowMs - this.config.sourceWindowMs;
    const requests = (this.sourceRequests.get(input.sourceKey) ?? []).filter(
      (timestamp) => timestamp > lowerBound
    );
    if (requests.length >= (input.sourceLimit ?? this.config.sourceLimit)) {
      this.sourceRequests.delete(input.sourceKey);
      this.sourceBlocks.set(input.sourceKey, input.nowMs + this.config.sourceBlockMs);
      return {
        distinctAccounts: this.currentDistinctAccounts(input.sourceKey, input.nowMs),
        retryAfterMs: this.config.sourceBlockMs,
        sourceThresholdCrossed: true,
        sprayThresholdCrossed: false
      };
    }

    requests.push(input.nowMs);
    this.sourceRequests.set(input.sourceKey, requests);
    const spray = this.observeSpray(input.sourceKey, input.accountKey, input.nowMs);
    return { retryAfterMs: 0, sourceThresholdCrossed: false, ...spray };
  }

  async readAccountBlock(input: AccountAttemptInput): Promise<{ retryAfterMs: number }> {
    const state = this.activeAccountState(input);
    return { retryAfterMs: Math.max(0, (state?.blockedUntil ?? 0) - input.nowMs) };
  }

  async recordAccountFailure(input: AccountAttemptInput): Promise<AccountFailureResult> {
    const activeState = this.activeAccountState(input);
    if (activeState?.blockedUntil && activeState.blockedUntil > input.nowMs) {
      return {
        attemptsRemaining: 0,
        escalationStage: activeState.escalationStage,
        retryAfterMs: activeState.blockedUntil - input.nowMs,
        thresholdCrossed: false
      };
    }

    const state = activeState ?? {
      blockedUntil: 0,
      escalationStage: 0,
      failures: 0,
      lastFailureAt: input.nowMs
    };
    state.blockedUntil = 0;
    state.failures += 1;
    state.lastFailureAt = input.nowMs;

    const threshold = input.accountFailuresPerStage ?? this.config.accountFailuresPerStage;
    if (state.failures < threshold) {
      this.accountStates.set(input.accountKey, state);
      return {
        attemptsRemaining: threshold - state.failures,
        escalationStage: state.escalationStage,
        retryAfterMs: 0,
        thresholdCrossed: false
      };
    }

    state.failures = 0;
    state.escalationStage = Math.min(
      state.escalationStage + 1,
      this.config.accountBlockDurationsMs.length
    );
    const blockDuration = this.config.accountBlockDurationsMs[state.escalationStage - 1]!;
    state.blockedUntil = input.nowMs + blockDuration;
    this.accountStates.set(input.accountKey, state);
    return {
      attemptsRemaining: 0,
      escalationStage: state.escalationStage,
      retryAfterMs: blockDuration,
      thresholdCrossed: true
    };
  }

  async clearAccountFailures(accountKey: string): Promise<void> {
    this.accountStates.delete(accountKey);
  }

  private activeAccountState(input: AccountAttemptInput): AccountState | undefined {
    const state = this.accountStates.get(input.accountKey);
    if (!state) return undefined;
    if (
      state.blockedUntil <= input.nowMs &&
      input.nowMs - Math.max(state.lastFailureAt, state.blockedUntil) >= this.config.accountWindowMs
    ) {
      this.accountStates.delete(input.accountKey);
      return undefined;
    }
    return state;
  }

  private observeSpray(sourceKey: string, accountKey: string, nowMs: number) {
    const state = this.sprayState(sourceKey, nowMs);
    state.accounts.set(accountKey, nowMs);
    const distinctAccounts = state.accounts.size;
    const sprayThresholdCrossed =
      distinctAccounts >= this.config.sprayDistinctAccounts && state.announcedUntil <= nowMs;
    if (sprayThresholdCrossed) state.announcedUntil = nowMs + this.config.sprayWindowMs;
    return { distinctAccounts, sprayThresholdCrossed };
  }

  private currentDistinctAccounts(sourceKey: string, nowMs: number): number {
    return this.sprayState(sourceKey, nowMs).accounts.size;
  }

  private sprayState(sourceKey: string, nowMs: number): SprayState {
    const state = this.sprayStates.get(sourceKey) ?? {
      accounts: new Map<string, number>(),
      announcedUntil: 0
    };
    const lowerBound = nowMs - this.config.sprayWindowMs;
    for (const [accountKey, seenAt] of state.accounts) {
      if (seenAt <= lowerBound) state.accounts.delete(accountKey);
    }
    this.sprayStates.set(sourceKey, state);
    return state;
  }
}
