import { describe, expect, it, vi } from "vitest";
import {
  SecurityRedisClient,
  SecurityRedisUnavailableError,
  type SecurityRedisConnection
} from "./security-redis.client.js";

function fakeConnection(results: unknown[]): SecurityRedisConnection {
  return {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
    eval: vi.fn().mockImplementation(async () => results.shift()),
    quit: vi.fn().mockResolvedValue("OK")
  };
}

describe("SecurityRedisClient", () => {
  it("lazily shares one bounded connection and closes it once", async () => {
    const connection = fakeConnection([[1], [2]]);
    const createConnection = vi.fn(() => connection);
    const client = new SecurityRedisClient("redis://private-redis:6379", createConnection);

    await expect(client.evaluate("return {1}", ["first"], [])).resolves.toEqual([1]);
    await expect(client.evaluate("return {2}", ["second"], [])).resolves.toEqual([2]);
    await client.onModuleDestroy();

    expect(createConnection).toHaveBeenCalledOnce();
    expect(connection.connect).toHaveBeenCalledOnce();
    expect(connection.quit).toHaveBeenCalledOnce();
    expect(connection.disconnect).toHaveBeenCalledOnce();
  });

  it("fails closed without exposing connection details", async () => {
    const connection = fakeConnection([]);
    vi.mocked(connection.connect).mockRejectedValueOnce(
      new Error("redis://user:secret@private-host:6379")
    );
    const client = new SecurityRedisClient("redis://private-redis:6379", () => connection);

    const error = await client.evaluate("return 1", [], []).catch((failure: unknown) => failure);

    expect(error).toBeInstanceOf(SecurityRedisUnavailableError);
    expect(String(error)).not.toContain("secret");
    expect(connection.disconnect).toHaveBeenCalledOnce();
  });

  it("does not create a connection when Redis is not configured", async () => {
    const createConnection = vi.fn(() => fakeConnection([]));
    const client = new SecurityRedisClient(undefined, createConnection);

    expect(client.isConfigured).toBe(false);
    await expect(client.evaluate("return 1", [], [])).rejects.toBeInstanceOf(
      SecurityRedisUnavailableError
    );
    expect(createConnection).not.toHaveBeenCalled();
  });
});
