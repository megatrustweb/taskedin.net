import { beforeEach, describe, expect, it, vi } from "vitest";
import { startWorker } from "./index.js";

const stubs = vi.hoisted(() => ({
  queue: vi.fn(),
  worker: vi.fn(),
  closeQueue: vi.fn(),
  closeWorker: vi.fn(),
  disconnect: vi.fn(),
  processJob: vi.fn(),
  poll: vi.fn(),
  stopPoll: vi.fn(),
  simulate: vi.fn()
}));

vi.mock("@taskedin/database/client", () => ({
  PrismaClient: class {
    $disconnect = stubs.disconnect;
  }
}));

vi.mock("@taskedin/odoo", () => ({ createSimulatedOdooService: stubs.simulate }));
vi.mock("./process-delivery.js", () => ({ processOdooSyncJob: stubs.processJob }));
vi.mock("./dispatch.js", () => ({
  dispatchDueOdooJobs: vi.fn(),
  pollDeliveries: stubs.poll
}));
vi.mock("bullmq", () => ({
  Queue: class {
    constructor(...args: unknown[]) {
      stubs.queue(...args);
    }
    on = vi.fn();
    close = stubs.closeQueue;
  },
  Worker: class {
    constructor(...args: unknown[]) {
      stubs.worker(...args);
    }
    on = vi.fn();
    close = stubs.closeWorker;
  }
}));

const env = {
  APP_ENV: "development",
  NODE_ENV: "development",
  ODOO_SIMULATION_ENABLED: "true",
  DATABASE_URL: "postgresql://fixture.invalid",
  REDIS_URL: "redis://fixture.invalid"
};

beforeEach(() => {
  vi.clearAllMocks();
  stubs.poll.mockReturnValue(stubs.stopPoll);
});

describe("Odoo simulation worker entry point", () => {
  it("cannot consume jobs in live mode, on staging, or in production", async () => {
    for (const patch of [
      { ODOO_SYNC_ENABLED: "true" },
      { APP_ENV: "staging" },
      { NODE_ENV: "production" },
      { ODOO_SIMULATION_ENABLED: undefined }
    ])
      await expect(startWorker({ ...env, ...patch })).resolves.toBeUndefined();
    expect(stubs.queue).not.toHaveBeenCalled();
    expect(stubs.worker).not.toHaveBeenCalled();
    expect(stubs.simulate).not.toHaveBeenCalled();
    expect(stubs.poll).not.toHaveBeenCalled();
  });

  it("does not silently fall back to another database or broker", async () => {
    await expect(startWorker({ ...env, DATABASE_URL: "" })).rejects.toThrow(
      "ODOO_SIMULATION_STORAGE_REQUIRED"
    );
    await expect(startWorker({ ...env, REDIS_URL: "" })).rejects.toThrow(
      "ODOO_SIMULATION_STORAGE_REQUIRED"
    );
    expect(stubs.queue).not.toHaveBeenCalled();
    expect(stubs.worker).not.toHaveBeenCalled();
  });

  it("owns a dedicated queue, worker and simulated connector until idempotent shutdown", async () => {
    const runtime = await startWorker(env);
    expect(stubs.simulate).toHaveBeenCalledExactlyOnceWith();
    expect(stubs.queue).toHaveBeenCalledWith(
      "odoo-sync-simulation",
      expect.objectContaining({
        prefix: "taskedin-odoo-simulation",
        connection: expect.objectContaining({ maxRetriesPerRequest: 1 })
      })
    );
    expect(stubs.worker).toHaveBeenCalledWith("odoo-sync-simulation", expect.any(Function), {
      prefix: "taskedin-odoo-simulation",
      concurrency: 1,
      connection: { url: env.REDIS_URL, maxRetriesPerRequest: null }
    });
    const handler = stubs.worker.mock.calls[0]?.[1];
    stubs.processJob.mockRejectedValueOnce(new Error("private diagnostic"));
    await expect(handler({ data: {} })).rejects.toThrow(/^ODOO_JOB_FAILED$/);
    await Promise.all([runtime?.close(), runtime?.close()]);
    for (const close of [stubs.closeQueue, stubs.closeWorker, stubs.disconnect, stubs.stopPoll]) {
      expect(close).toHaveBeenCalledOnce();
    }
  });

  it("continues closing other dependencies after a queue error", async () => {
    const runtime = await startWorker({ ...env, QUEUE_PREFIX: "my-fixture" });
    expect(stubs.queue.mock.calls[0]?.[1].prefix).toBe("my-fixture");
    expect(stubs.worker.mock.calls[0]?.[2].prefix).toBe("my-fixture");
    stubs.closeQueue.mockRejectedValueOnce(new Error("private diagnostic"));
    await expect(runtime?.close()).rejects.toThrow(/^ODOO_CLOSE_FAILED$/);
    expect(stubs.disconnect).toHaveBeenCalledOnce();
    expect(stubs.closeWorker).toHaveBeenCalledOnce();
  });
});
