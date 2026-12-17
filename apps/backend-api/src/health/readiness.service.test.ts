import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ReadinessService,
  type ReadinessDatabase,
  type ReadinessRedisClient,
  type ReadinessRedisFactory
} from "./readiness.service.js";

function dependencies(redisUrl = "redis://configured.internal") {
  const database: ReadinessDatabase = { probe: vi.fn().mockResolvedValue(undefined) };
  const redis: ReadinessRedisClient = {
    connect: vi.fn().mockResolvedValue(undefined),
    ping: vi.fn().mockResolvedValue("PONG"),
    quit: vi.fn().mockResolvedValue("OK"),
    disconnect: vi.fn()
  };
  const redisFactory: ReadinessRedisFactory = vi.fn(() => redis);
  return {
    database,
    redis,
    redisFactory,
    service: new ReadinessService(database, redisFactory, redisUrl)
  };
}

afterEach(() => vi.useRealTimers());

describe("ReadinessService", () => {
  it("reports ready only after live database and Redis probes", async () => {
    const { database, redis, service } = dependencies();
    await expect(service.isReady()).resolves.toBe(true);
    expect(database.probe).toHaveBeenCalledOnce();
    expect(redis.connect).toHaveBeenCalledOnce();
    expect(redis.ping).toHaveBeenCalledOnce();
  });

  it("reports unavailable when the database fails", async () => {
    const { database, service } = dependencies();
    vi.mocked(database.probe).mockRejectedValue(new Error("postgresql://secret@private-db"));
    await expect(service.isReady()).resolves.toBe(false);
  });

  it("reports unavailable when Redis fails or does not reply PONG", async () => {
    const failed = dependencies();
    vi.mocked(failed.redis.ping).mockRejectedValue(new Error("redis://secret@private-redis"));
    await expect(failed.service.isReady()).resolves.toBe(false);

    const wrongReply = dependencies();
    vi.mocked(wrongReply.redis.ping).mockResolvedValue("LOADING");
    await expect(wrongReply.service.isReady()).resolves.toBe(false);
  });

  it("recreates a failed Redis connection and becomes ready after recovery", async () => {
    const first = dependencies();
    await expect(first.service.isReady()).resolves.toBe(true);
    vi.mocked(first.redis.ping).mockRejectedValueOnce(new Error("connection lost"));
    await expect(first.service.isReady()).resolves.toBe(false);

    const recovered: ReadinessRedisClient = {
      connect: vi.fn().mockResolvedValue(undefined),
      ping: vi.fn().mockResolvedValue("PONG"),
      quit: vi.fn().mockResolvedValue("OK"),
      disconnect: vi.fn()
    };
    vi.mocked(first.redisFactory).mockReturnValue(recovered);
    await expect(first.service.isReady()).resolves.toBe(true);

    expect(first.redis.disconnect).toHaveBeenCalledOnce();
    expect(first.redisFactory).toHaveBeenCalledTimes(2);
    expect(recovered.connect).toHaveBeenCalledOnce();
  });

  it("shares Redis connection setup across concurrent readiness checks", async () => {
    const { redis, service } = dependencies();
    let finishConnect: (() => void) | undefined;
    vi.mocked(redis.connect).mockReturnValue(
      new Promise((resolve) => {
        finishConnect = () => resolve(undefined);
      })
    );

    const first = service.isReady();
    const second = service.isReady();
    await vi.waitFor(() => expect(redis.connect).toHaveBeenCalledOnce());
    finishConnect?.();

    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(redis.connect).toHaveBeenCalledOnce();
  });

  it("bounds a dependency probe to two seconds", async () => {
    vi.useFakeTimers();
    const { database, service } = dependencies();
    vi.mocked(database.probe).mockReturnValue(new Promise(() => undefined));
    const result = service.isReady();
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(result).resolves.toBe(false);
  });

  it("allows Redis to be absent when it is not configured", async () => {
    const { database, redisFactory, service } = dependencies("");
    await expect(service.isReady()).resolves.toBe(true);
    expect(database.probe).toHaveBeenCalledOnce();
    expect(redisFactory).not.toHaveBeenCalled();
  });

  it("releases its lazily created Redis connection on teardown", async () => {
    const { redis, service } = dependencies();
    await service.isReady();
    await service.onModuleDestroy();
    expect(redis.quit).toHaveBeenCalledOnce();
    expect(redis.disconnect).toHaveBeenCalledOnce();
  });
});
