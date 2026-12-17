import type { ThrottlerStorage } from "@nestjs/throttler";
import {
  SecurityRedisUnavailableError,
  type SecurityRedisEvaluator
} from "../redis/security-redis.client.js";

const INCREMENT_SCRIPT = `
local ttl = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local blockDuration = tonumber(ARGV[3])
local blockTtl = redis.call('PTTL', KEYS[2])
if blockTtl > 0 then
  local blockedHits = tonumber(redis.call('GET', KEYS[1]) or (limit + 1))
  local blockedWindowTtl = redis.call('PTTL', KEYS[1])
  if blockedWindowTtl < 0 then blockedWindowTtl = 0 end
  return {blockedHits, math.ceil(blockedWindowTtl / 1000), 1, math.ceil(blockTtl / 1000)}
end
local totalHits = redis.call('INCR', KEYS[1])
if totalHits == 1 then redis.call('PEXPIRE', KEYS[1], ttl) end
local windowTtl = redis.call('PTTL', KEYS[1])
local isBlocked = 0
local timeToBlockExpire = 0
if totalHits > limit then
  redis.call('SET', KEYS[2], '1', 'PX', blockDuration)
  isBlocked = 1
  timeToBlockExpire = math.ceil(blockDuration / 1000)
end
return {totalHits, math.ceil(windowTtl / 1000), isBlocked, timeToBlockExpire}
`;

export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(
    private readonly redis: SecurityRedisEvaluator,
    private readonly keyPrefix: string
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string
  ): ReturnType<ThrottlerStorage["increment"]> {
    const baseKey = `${this.keyPrefix}:${throttlerName}:${key}`;
    const result = await this.redis.evaluate(
      INCREMENT_SCRIPT,
      [`${baseKey}:window`, `${baseKey}:block`],
      [ttl, limit, blockDuration]
    );
    const [totalHits, timeToExpire, blocked, timeToBlockExpire] = numericTuple(result);
    return {
      totalHits,
      timeToExpire,
      isBlocked: blocked === 1,
      timeToBlockExpire
    };
  }
}

function numericTuple(value: unknown): [number, number, number, number] {
  if (!Array.isArray(value) || value.length !== 4) throw new SecurityRedisUnavailableError();
  const tuple = value.map(Number);
  if (tuple.some((item) => !Number.isSafeInteger(item) || item < 0)) {
    throw new SecurityRedisUnavailableError();
  }
  return tuple as [number, number, number, number];
}
