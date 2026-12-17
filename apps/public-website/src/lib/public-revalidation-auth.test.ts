import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createPublicRevalidationHandler } from "./public-revalidation-handler";
const secret = "1".repeat(64);
const event = {
  version: 1,
  id: "35511513-b33f-43ee-96fc-f22cadfd2b16",
  occurredAt: new Date().toISOString(),
  scope: "pages",
  pageIds: [],
  paths: ["/en/features/one"],
  collections: [],
  shellScopes: [],
  structural: false
};
function request(value: unknown = event, stamp = String(Date.now()), signed = true) {
  const body = typeof value === "string" ? value : JSON.stringify(value);
  return new Request("http://localhost/api/internal/public-revalidate", {
    method: "POST",
    body,
    headers: {
      "x-taskedin-revalidate-time": stamp,
      "x-taskedin-revalidate-signature": signed
        ? createHmac("sha256", secret)
            .update(stamp + "." + body)
            .digest("hex")
        : "0".repeat(64)
    }
  });
}
function setup(config = { enabled: true, secret }) {
  const invalidated = vi.fn(),
    schedule = vi.fn<(work: () => Promise<void>) => void>(),
    warm = vi.fn(async () => {});
  return {
    invalidated,
    schedule,
    warm,
    handle: createPublicRevalidationHandler({ ...config, revalidate: invalidated, schedule, warm })
  };
}
describe("authenticated public invalidation", () => {
  it("expires scoped tags before scheduling owned warm-up; repeated events are safe", async () => {
    const s = setup();
    for (let i = 0; i < 2; i++) expect((await s.handle(request())).status).toBe(200);
    expect(s.invalidated).toHaveBeenCalledWith(expect.stringMatching(/^public:path:/), {
      expire: 0
    });
    expect(s.invalidated).not.toHaveBeenCalledWith("public:all:v1", expect.anything());
    expect(s.warm).not.toHaveBeenCalled();
    await s.schedule.mock.calls[0]![0]();
    expect(s.warm).toHaveBeenCalled();
  });
  it("fails closed when disabled or missing a strong secret", async () => {
    expect((await setup({ enabled: false, secret }).handle(request())).status).toBe(404);
    expect((await setup({ enabled: true, secret: "" }).handle(request())).status).toBe(503);
  });
  it.each([
    () => request(event, String(Date.now() - 61000)),
    () => request(event, String(Date.now()), false)
  ])("rejects stale and invalid signatures", async (make) => {
    const s = setup();
    expect((await s.handle(make())).status).toBe(401);
    expect(s.schedule).not.toHaveBeenCalled();
  });
  it.each([
    { ...event, tags: ["anything"] },
    { ...event, paths: ["https://invalid.test"] },
    { ...event, structural: true },
    "x".repeat(16385)
  ])("rejects oversized or arbitrary inputs", async (value) => {
    const s = setup();
    expect([400, 413]).toContain((await s.handle(request(value))).status);
    expect(s.invalidated).not.toHaveBeenCalled();
  });
});
