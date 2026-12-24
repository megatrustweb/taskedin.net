import { createHash, randomBytes } from "node:crypto";
import {
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SecurityRedisClient } from "../../common/redis/security-redis.client.js";
import { editorialSnapshotBytes as maxSnapshotBytes } from "../../config/editorial-body-parser.js";

export const previewSeconds = 600;

@Injectable()
export class PrivatePreviewStore {
  constructor(
    @Inject(SecurityRedisClient) private readonly redis: SecurityRedisClient,
    @Inject(ConfigService) private readonly config: ConfigService
  ) {}

  private key(token: string) {
    const digest = createHash("sha256").update(token).digest("hex");
    const prefix = this.config.get<string>("QUEUE_PREFIX")?.trim() || "taskedin";
    return `${prefix}:private-preview:v1:${digest}`;
  }

  async issue(snapshot: object) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + previewSeconds * 1000;
    const value = JSON.stringify({ ...snapshot, expiresAt });
    if (Buffer.byteLength(value) > maxSnapshotBytes) throw new PayloadTooLargeException();
    try {
      const stored = await this.redis.evaluate(
        "return redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2], 'NX')",
        [this.key(token)],
        [value, previewSeconds]
      );
      if (stored !== "OK") throw new ServiceUnavailableException();
      return { token, expiresAt };
    } catch {
      throw new ServiceUnavailableException();
    }
  }

  async read(token: string) {
    if (!/^[a-zA-Z0-9_-]{43}$/u.test(token)) throw new NotFoundException();
    let stored: unknown;
    try {
      stored = await this.redis.evaluate(
        "return redis.call('GET', KEYS[1])",
        [this.key(token)],
        []
      );
    } catch {
      throw new ServiceUnavailableException();
    }
    if (typeof stored === "string" && Buffer.byteLength(stored) <= maxSnapshotBytes) {
      try {
        const data = JSON.parse(stored) as { expiresAt: number };
        if (Number.isSafeInteger(data?.expiresAt) && data.expiresAt > Date.now()) return data;
      } catch {
        // Treat corrupt or expired snapshots as missing without exposing their content.
      }
    }
    throw new NotFoundException();
  }
}
