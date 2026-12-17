import type { OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";

export interface SecurityRedisConnection {
  connect(): Promise<unknown>;
  disconnect(): void;
  eval(script: string, numberOfKeys: number, ...args: Array<string | number>): Promise<unknown>;
  quit(): Promise<unknown>;
}

export interface SecurityRedisEvaluator {
  evaluate(script: string, keys: string[], args: Array<string | number>): Promise<unknown>;
}

export type SecurityRedisFactory = (url: string) => SecurityRedisConnection;

export class SecurityRedisUnavailableError extends Error {
  constructor() {
    super("Shared security state is unavailable.");
    this.name = "SecurityRedisUnavailableError";
  }
}

export class SecurityRedisClient implements SecurityRedisEvaluator, OnModuleDestroy {
  private client?: SecurityRedisConnection;
  private connection?: Promise<SecurityRedisConnection>;

  constructor(
    private readonly redisUrl?: string,
    private readonly createRedis: SecurityRedisFactory = defaultRedisFactory
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.redisUrl);
  }

  async evaluate(script: string, keys: string[], args: Array<string | number>): Promise<unknown> {
    try {
      const client = await this.connectedClient();
      return await client.eval(script, keys.length, ...keys, ...args);
    } catch {
      this.resetConnection();
      throw new SecurityRedisUnavailableError();
    }
  }

  async onModuleDestroy(): Promise<void> {
    const client = this.client;
    this.client = undefined;
    this.connection = undefined;
    if (!client) return;
    try {
      await client.quit();
    } finally {
      client.disconnect();
    }
  }

  private async connectedClient(): Promise<SecurityRedisConnection> {
    if (this.connection) return this.connection;
    if (!this.redisUrl) throw new SecurityRedisUnavailableError();
    const client = (this.client ??= this.createRedis(this.redisUrl));
    const connection = client.connect().then(() => client);
    this.connection = connection;
    try {
      return await connection;
    } catch {
      this.resetConnection(client);
      throw new SecurityRedisUnavailableError();
    }
  }

  private resetConnection(client = this.client): void {
    if (!client || this.client !== client) return;
    this.client = undefined;
    this.connection = undefined;
    client.disconnect();
  }
}

function defaultRedisFactory(url: string): SecurityRedisConnection {
  return new Redis(url, {
    connectTimeout: 2_000,
    enableOfflineQueue: false,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null
  });
}
