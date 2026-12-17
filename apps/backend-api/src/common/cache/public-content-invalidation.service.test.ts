import { describe, expect, it, vi } from "vitest";
import { PublicContentInvalidationService } from "./public-content-invalidation.service.js";
const event = {
  version: 1,
  id: "35511513-b33f-43ee-96fc-f22cadfd2b16",
  occurredAt: new Date().toISOString(),
  scope: "pages",
  pageIds: [],
  paths: ["/en"],
  collections: [],
  shellScopes: [],
  structural: false,
  routesChanged: false
} as const;
describe("best-effort invalidation delivery", () => {
  it("invalidates API cache before signed bounded delivery", async () => {
    const order: string[] = [];
    const cache = { invalidate: vi.fn(() => order.push("cache")) };
    const fetcher = vi.fn<typeof fetch>(async () => {
      order.push("fetch");
      return new Response(null, { status: 200 });
    });
    const config = {
      get: (key: string) =>
        ({
          PUBLIC_REVALIDATION_ENABLED: "true",
          PUBLIC_REVALIDATION_INTERNAL_URL: "http://localhost:3000/api/internal/public-revalidate",
          PUBLIC_REVALIDATION_HMAC_SECRET: "a".repeat(64)
        })[key]
    };
    const service = new PublicContentInvalidationService(
      config as never,
      cache as never,
      {} as never
    );
    await service.deliver(
      { ...event, pageIds: [], paths: ["/en"], collections: [], shellScopes: [] },
      fetcher
    );
    expect(order).toEqual(["cache", "fetch"]);
    expect(cache.invalidate).toHaveBeenCalledWith("bootstrap:v1");
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      redirect: "manual",
      signal: expect.any(AbortSignal),
      headers: expect.objectContaining({
        "x-taskedin-revalidate-signature": expect.stringMatching(/^[a-f0-9]{64}$/)
      })
    });
  });
  it("does not undo success on callback failure", async () => {
    const service = new PublicContentInvalidationService(
      { get: () => "true" } as never,
      { invalidate: vi.fn() } as never,
      {} as never
    );
    await expect(
      service.deliver(
        { ...event, pageIds: [], paths: ["/en"], collections: [], shellScopes: [] },
        async () => {
          throw new Error("private upstream text");
        }
      )
    ).resolves.toBeUndefined();
  });
});
