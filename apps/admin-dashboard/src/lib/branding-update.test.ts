import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiClient } from "./api-client";

describe("Branding updates", () => {
  const api = new AdminApiClient("https://api.test");
  const version = "2026-12-17T13:25:20.122Z";
  const next = "2026-12-17T13:25:25.009Z";
  const headerConfig = { bannerText: { ar: "أخبار", en: "News" } };

  afterEach(() => vi.unstubAllGlobals());

  it("sends only header data with the version and returns the next timestamp", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ id: "brand", updatedAt: next }));
    vi.stubGlobal("fetch", fetch);
    const saved = await api.updateBranding({ headerConfig, expectedUpdatedAt: version });
    expect(saved.updatedAt).toBe(next);
    expect(fetch.mock.calls[0]?.[0]).toBe("https://api.test/settings/branding");
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
      headerConfig,
      expectedUpdatedAt: version
    });
  });

  it("removes read-only fields, theme and unrelated header data from a branding record", async () => {
    const fetch = vi
      .fn()
      .mockImplementation(async () => Response.json({ id: "brand", updatedAt: next }));
    vi.stubGlobal("fetch", fetch);
    const full = {
      id: "brand",
      updatedAt: version,
      brandNameEn: "Taskedin",
      updatedById: "old",
      headerConfig,
      themeConfig: {}
    };
    await api.updateBranding(full);
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
      brandNameEn: "Taskedin",
      expectedUpdatedAt: version
    });
    await api.updateBranding({ ...full, expectedUpdatedAt: version });
    expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({
      brandNameEn: "Taskedin",
      expectedUpdatedAt: version,
      headerConfig
    });
  });

  it("preserves 409 conflicts without retrying or discarding the submitted draft", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ code: "SITE_STRUCTURE_CONFLICT" }, { status: 409 }));
    vi.stubGlobal("fetch", fetch);
    const draft = { headerConfig, expectedUpdatedAt: version };
    await expect(api.updateBranding(draft)).rejects.toMatchObject({
      status: 409,
      body: { code: "SITE_STRUCTURE_CONFLICT" }
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(draft).toEqual({ headerConfig, expectedUpdatedAt: version });
  });
});
