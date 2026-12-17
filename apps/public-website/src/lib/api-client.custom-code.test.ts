import { afterEach, describe, expect, it, vi } from "vitest";

import type { PublicApiError } from "./api-client";
import { getPublicCustomCodeSource } from "./api-client";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";

function source(overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    pageWidgetId,
    language: "en",
    html: "<section>Safe source</section>",
    css: "section { color: #25212a; }",
    javascript: "document.body.dataset.ready = 'true';",
    javascriptEnabled: true,
    frameTitle: "Custom content",
    frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 },
    ...overrides
  };
}

describe("public custom-code API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("requests one encoded locale from the configured backend with no-store caching", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve(source()),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test/api/v1/");
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicCustomCodeSource(pageWidgetId, "en")).resolves.toEqual(source());
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.test/api/v1/public/custom-code/${pageWidgetId}?language=en`,
      expect.objectContaining({ cache: "no-store" })
    );
  });

  it("strictly rejects malformed or mismatched backend source", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        json: () => Promise.resolve(source({ extra: "not allowed" })),
        ok: true,
        status: 200,
        statusText: "OK"
      })
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve(source({ pageWidgetId: "22222222-2222-4222-8222-222222222222" })),
        ok: true,
        status: 200,
        statusText: "OK"
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve(source({ language: "ar" })),
        ok: true,
        status: 200,
        statusText: "OK"
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicCustomCodeSource(pageWidgetId, "en")).rejects.toMatchObject({
      status: 502
    });
    await expect(getPublicCustomCodeSource(pageWidgetId, "en")).rejects.toMatchObject({
      status: 502
    });
    await expect(getPublicCustomCodeSource(pageWidgetId, "en")).rejects.toMatchObject({
      status: 502
    });
  });

  it("preserves backend not-found and unavailable status without accepting a caller URL", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404, statusText: "Not Found" })
      .mockResolvedValueOnce({ ok: false, status: 503, statusText: "Unavailable" });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicCustomCodeSource(pageWidgetId, "ar")).rejects.toEqual(
      expect.objectContaining<Partial<PublicApiError>>({ status: 404 })
    );
    await expect(getPublicCustomCodeSource(pageWidgetId, "ar")).rejects.toEqual(
      expect.objectContaining<Partial<PublicApiError>>({ status: 503 })
    );
    expect(fetchMock.mock.calls.flat().join(" ")).not.toContain("attacker.example");
  });
});
