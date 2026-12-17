import { createHash } from "node:crypto";
import type { SecurityRedisEvaluator } from "../common/redis/security-redis.client.js";

const REVOKE_SCRIPT = `
redis.call('SET', KEYS[1], '1', 'PX', tonumber(ARGV[1]))
return 1
`;
const READ_SCRIPT = `return redis.call('EXISTS', KEYS[1])`;

export abstract class SessionRevocationStore {
  abstract isRevoked(jti: string): Promise<boolean>;
  abstract revoke(jti: string, expiresAtMs: number): Promise<void>;
}

export class MemorySessionRevocationStore implements SessionRevocationStore {
  private readonly revokedUntil = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {}

  async isRevoked(jti: string): Promise<boolean> {
    const expiresAt = this.revokedUntil.get(jti);
    if (!expiresAt) return false;
    if (expiresAt <= this.now()) {
      this.revokedUntil.delete(jti);
      return false;
    }
    return true;
  }

  async revoke(jti: string, expiresAtMs: number): Promise<void> {
    if (expiresAtMs > this.now()) this.revokedUntil.set(jti, expiresAtMs);
  }
}

export class RedisSessionRevocationStore implements SessionRevocationStore {
  constructor(
    private readonly redis: SecurityRedisEvaluator,
    private readonly keyPrefix: string,
    private readonly now: () => number = Date.now
  ) {}

  async isRevoked(jti: string): Promise<boolean> {
    const result = Number(await this.redis.evaluate(READ_SCRIPT, [this.key(jti)], []));
    if (result !== 0 && result !== 1) throw new Error("Session revocation state is unavailable.");
    return result === 1;
  }

  async revoke(jti: string, expiresAtMs: number): Promise<void> {
    const ttlMs = Math.ceil(expiresAtMs - this.now());
    if (ttlMs <= 0) return;
    const result = Number(await this.redis.evaluate(REVOKE_SCRIPT, [this.key(jti)], [ttlMs]));
    if (result !== 1) throw new Error("Session revocation state is unavailable.");
  }

  private key(jti: string): string {
    const digest = createHash("sha256").update(jti, "utf8").digest("hex");
    return `${this.keyPrefix}:${digest}`;
  }
}
