import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";

export const READINESS_DATABASE = Symbol("READINESS_DATABASE");
export const READINESS_REDIS_FACTORY = Symbol("READINESS_REDIS_FACTORY");
export const READINESS_REDIS_URL = Symbol("READINESS_REDIS_URL");

export interface ReadinessDatabase {
  probe(): Promise<void>;
}

export interface ReadinessRedisClient {
  connect(): Promise<unknown>;
  ping(): Promise<string>;
  quit(): Promise<unknown>;
  disconnect(): void;
}

export type ReadinessRedisFactory = (url: string) => ReadinessRedisClient;

const PROBE_TIMEOUT_MS = 2_000;

@Injectable()
export class ReadinessService implements OnModuleDestroy {
  private redisClient?: ReadinessRedisClient;
  private redisConnected = false;
  private redisProbe?: Promise<void>;

  constructor(
    @Inject(READINESS_DATABASE) private readonly database: ReadinessDatabase,
    @Inject(READINESS_REDIS_FACTORY) private readonly createRedis: ReadinessRedisFactory,
    @Inject(READINESS_REDIS_URL) private readonly redisUrl?: string
  ) {}

  async isReady(): Promise<boolean> {
    const checks = [this.withTimeout(this.database.probe())];
    if (this.redisUrl) {
      checks.push(this.withTimeout(this.probeRedis(this.redisUrl), () => this.resetRedis()));
    }

    try {
      const results = await Promise.all(checks);
      return results.every(Boolean);
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    const client = this.redisClient;
    if (!client) return;
    this.redisClient = undefined;
    this.redisConnected = false;
    this.redisProbe = undefined;
    try {
      await this.withTimeout(client.quit());
    } finally {
      client.disconnect();
    }
  }

  private async probeRedis(url: string): Promise<void> {
    if (this.redisProbe) return this.redisProbe;
    const probe = this.runRedisProbe(url);
    this.redisProbe = probe;
    const clearProbe = () => {
      if (this.redisProbe === probe) this.redisProbe = undefined;
    };
    probe.then(clearProbe, clearProbe);
    return probe;
  }

  private async runRedisProbe(url: string): Promise<void> {
    const client = (this.redisClient ??= this.createRedis(url));
    try {
      if (!this.redisConnected) {
        await client.connect();
        if (this.redisClient !== client) throw new Error("Redis probe superseded");
        this.redisConnected = true;
      }
      if ((await client.ping()) !== "PONG") throw new Error("Redis readiness failed");
    } catch (error) {
      this.resetRedis(client);
      throw error;
    }
  }

  private resetRedis(client = this.redisClient): void {
    if (!client || this.redisClient !== client) return;
    client.disconnect();
    this.redisClient = undefined;
    this.redisConnected = false;
    this.redisProbe = undefined;
  }

  private async withTimeout(operation: Promise<unknown>, onTimeout?: () => void): Promise<boolean> {
    operation.catch(() => undefined);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => {
            onTimeout?.();
            reject(new Error("Readiness probe timed out"));
          }, PROBE_TIMEOUT_MS);
        })
      ]);
      return true;
    } catch {
      return false;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}
