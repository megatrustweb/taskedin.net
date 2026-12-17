import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PublicReadCacheService } from "./public-read-cache.service.js";

describe("PublicReadCacheService", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-02T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces concurrent misses and reuses the value for 60 seconds", async () => {
    const cache = new PublicReadCacheService();
    const loader = vi.fn().mockResolvedValue({ version: 1 });

    const first = cache.getOrLoad("bootstrap:v1", loader);
    const second = cache.getOrLoad("bootstrap:v1", loader);

    await expect(Promise.all([first, second])).resolves.toEqual([{ version: 1 }, { version: 1 }]);
    await expect(cache.getOrLoad("bootstrap:v1", loader)).resolves.toEqual({ version: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("reloads after expiry and immediately after invalidation", async () => {
    const cache = new PublicReadCacheService();
    const loader = vi
      .fn<() => Promise<number>>()
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3);

    await expect(cache.getOrLoad("bootstrap:v1", loader)).resolves.toBe(1);
    vi.advanceTimersByTime(60_001);
    await expect(cache.getOrLoad("bootstrap:v1", loader)).resolves.toBe(2);
    cache.invalidate("bootstrap:v1");
    await expect(cache.getOrLoad("bootstrap:v1", loader)).resolves.toBe(3);
  });

  it("does not cache rejected loads", async () => {
    const cache = new PublicReadCacheService();
    const loader = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce("recovered");

    await expect(cache.getOrLoad("bootstrap:v1", loader)).rejects.toThrow("database unavailable");
    await expect(cache.getOrLoad("bootstrap:v1", loader)).resolves.toBe("recovered");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("keeps a bounded entry set and evicts the oldest entry when full", async () => {
    const cache = new PublicReadCacheService({ defaultTtlMs: 60_000, maxEntries: 2 });
    const loaders = {
      first: vi.fn().mockResolvedValue("first"),
      second: vi.fn().mockResolvedValue("second"),
      third: vi.fn().mockResolvedValue("third")
    };

    await cache.getOrLoad("first", loaders.first);
    await cache.getOrLoad("second", loaders.second);
    await cache.getOrLoad("third", loaders.third);
    await cache.getOrLoad("second", loaders.second);
    await cache.getOrLoad("first", loaders.first);

    expect(loaders.second).toHaveBeenCalledTimes(1);
    expect(loaders.first).toHaveBeenCalledTimes(2);
  });

  it("prunes expired entries before applying the size bound", async () => {
    const cache = new PublicReadCacheService({ defaultTtlMs: 10, maxEntries: 2 });
    const first = vi.fn().mockResolvedValue("first");
    const second = vi.fn().mockResolvedValue("second");
    const third = vi.fn().mockResolvedValue("third");

    await cache.getOrLoad("first", first);
    vi.advanceTimersByTime(11);
    await cache.getOrLoad("second", second);
    await cache.getOrLoad("third", third);
    await cache.getOrLoad("second", second);

    expect(second).toHaveBeenCalledTimes(1);
    await cache.getOrLoad("first", first);
    expect(first).toHaveBeenCalledTimes(2);
  });
});
