import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";
import type { LoginProtectionConfig } from "./login-protection.config.js";
import type {
  AccountAttemptInput,
  AccountFailureResult,
  LoginProtectionStore,
  SourceAttemptInput,
  SourceAttemptResult
} from "./login-protection.store.js";
import { LoginProtectionStoreUnavailableError } from "./login-protection.store.js";

const SOURCE_SCRIPT = `
local now = tonumber(ARGV[1])
local blockedUntil = tonumber(redis.call('GET', KEYS[2]) or '0')
if blockedUntil > now then
  return {blockedUntil - now, 0, redis.call('ZCARD', KEYS[3]), 0}
end
if blockedUntil > 0 then redis.call('DEL', KEYS[2]) end
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - tonumber(ARGV[5]))
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[4]) then
  local untilAt = now + tonumber(ARGV[6])
  redis.call('SET', KEYS[2], untilAt, 'PX', tonumber(ARGV[6]))
  redis.call('DEL', KEYS[1])
  return {tonumber(ARGV[6]), 0, redis.call('ZCARD', KEYS[3]), 1}
end
redis.call('ZADD', KEYS[1], now, ARGV[2])
redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[5]))
redis.call('ZREMRANGEBYSCORE', KEYS[3], '-inf', now - tonumber(ARGV[8]))
redis.call('ZADD', KEYS[3], now, ARGV[3])
redis.call('PEXPIRE', KEYS[3], tonumber(ARGV[8]))
local distinct = redis.call('ZCARD', KEYS[3])
local crossed = 0
if distinct >= tonumber(ARGV[7]) and redis.call('EXISTS', KEYS[4]) == 0 then
  redis.call('SET', KEYS[4], '1', 'PX', tonumber(ARGV[8]))
  crossed = 1
end
return {0, crossed, distinct, 0}
`;

const ACCOUNT_READ_SCRIPT = `
local now = tonumber(ARGV[1])
local blockedUntil = tonumber(redis.call('HGET', KEYS[1], 'blockedUntil') or '0')
if blockedUntil > now then return {blockedUntil - now} end
local lastFailureAt = tonumber(redis.call('HGET', KEYS[1], 'lastFailureAt') or '0')
if lastFailureAt > 0 and now - math.max(lastFailureAt, blockedUntil) >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
end
return {0}
`;

const ACCOUNT_FAILURE_SCRIPT = `
local now = tonumber(ARGV[1])
local blockedUntil = tonumber(redis.call('HGET', KEYS[1], 'blockedUntil') or '0')
local stage = tonumber(redis.call('HGET', KEYS[1], 'stage') or '0')
if blockedUntil > now then return {blockedUntil - now, stage, 0, 0} end
local lastFailureAt = tonumber(redis.call('HGET', KEYS[1], 'lastFailureAt') or '0')
local failures = tonumber(redis.call('HGET', KEYS[1], 'failures') or '0')
if lastFailureAt == 0 or now - math.max(lastFailureAt, blockedUntil) >= tonumber(ARGV[2]) then
  stage = 0
  failures = 0
end
failures = failures + 1
if failures < tonumber(ARGV[3]) then
  redis.call('HSET', KEYS[1], 'failures', failures, 'stage', stage, 'lastFailureAt', now, 'blockedUntil', 0)
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[2]))
  return {0, stage, 0, tonumber(ARGV[3]) - failures}
end
stage = math.min(stage + 1, 4)
local duration = tonumber(ARGV[3 + stage])
blockedUntil = now + duration
redis.call('HSET', KEYS[1], 'failures', 0, 'stage', stage, 'lastFailureAt', now, 'blockedUntil', blockedUntil)
redis.call('PEXPIRE', KEYS[1], duration + tonumber(ARGV[2]))
return {duration, stage, 1, 0}
`;

const ACCOUNT_CLEAR_SCRIPT = `return redis.call('DEL', KEYS[1])`;

export class RedisLoginProtectionStore implements LoginProtectionStore {
  constructor(
    private readonly config: LoginProtectionConfig,
    private readonly redis: SecurityRedisEvaluator
  ) {}

  async consumeSource(input: SourceAttemptInput): Promise<SourceAttemptResult> {
    const sourcePrefix = `${this.config.redisKeyPrefix}:source:${input.sourceKey}`;
    const result = await this.evaluate(
      SOURCE_SCRIPT,
      [
        `${sourcePrefix}:requests`,
        `${sourcePrefix}:block`,
        `${sourcePrefix}:spray`,
        `${sourcePrefix}:spray-alert`
      ],
      [
        input.nowMs,
        input.requestId,
        input.accountKey,
        input.sourceLimit ?? this.config.sourceLimit,
        this.config.sourceWindowMs,
        this.config.sourceBlockMs,
        this.config.sprayDistinctAccounts,
        this.config.sprayWindowMs
      ]
    );
    const [retryAfterMs, sprayThresholdCrossed, distinctAccounts, sourceThresholdCrossed] =
      numericTuple(result, 4);
    return {
      distinctAccounts,
      retryAfterMs,
      sourceThresholdCrossed: sourceThresholdCrossed === 1,
      sprayThresholdCrossed: sprayThresholdCrossed === 1
    };
  }

  async readAccountBlock(input: AccountAttemptInput): Promise<{ retryAfterMs: number }> {
    const result = await this.evaluate(
      ACCOUNT_READ_SCRIPT,
      [this.accountKey(input.accountKey)],
      [input.nowMs, this.config.accountWindowMs]
    );
    return { retryAfterMs: numericTuple(result, 1)[0] };
  }

  async recordAccountFailure(input: AccountAttemptInput): Promise<AccountFailureResult> {
    const result = await this.evaluate(
      ACCOUNT_FAILURE_SCRIPT,
      [this.accountKey(input.accountKey)],
      [
        input.nowMs,
        this.config.accountWindowMs,
        input.accountFailuresPerStage ?? this.config.accountFailuresPerStage,
        ...this.config.accountBlockDurationsMs
      ]
    );
    const [retryAfterMs, escalationStage, thresholdCrossed, attemptsRemaining] = numericTuple(
      result,
      4
    );
    return {
      attemptsRemaining,
      escalationStage,
      retryAfterMs,
      thresholdCrossed: thresholdCrossed === 1
    };
  }

  async clearAccountFailures(accountKey: string): Promise<void> {
    await this.evaluate(ACCOUNT_CLEAR_SCRIPT, [this.accountKey(accountKey)], []);
  }

  private accountKey(accountKey: string): string {
    return `${this.config.redisKeyPrefix}:account:${accountKey}`;
  }

  private async evaluate(
    script: string,
    keys: string[],
    args: Array<string | number>
  ): Promise<unknown> {
    try {
      return await this.redis.evaluate(script, keys, args);
    } catch {
      throw new LoginProtectionStoreUnavailableError();
    }
  }
}

function numericTuple(value: unknown, length: number): number[] {
  if (!Array.isArray(value) || value.length !== length) {
    throw new LoginProtectionStoreUnavailableError();
  }
  const tuple = value.map(Number);
  if (tuple.some((item) => !Number.isSafeInteger(item) || item < 0)) {
    throw new LoginProtectionStoreUnavailableError();
  }
  return tuple;
}
