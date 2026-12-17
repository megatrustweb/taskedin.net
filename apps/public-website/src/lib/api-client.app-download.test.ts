import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getPublicAppDownloadOptions,
  getPublicAppDownloadScan,
  PublicApiError
} from "./api-client";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";

function response(payload: unknown) {
  return {
    json: () => Promise.resolve(payload),
    ok: true,
    status: 200,
    statusText: "OK"
  };
}

describe("public app download API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("forwards only the user-agent input and disables caching for scans", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ platform: "ios", destinationUrl: iosUrl, iosUrl, androidUrl }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicAppDownloadScan(pageWidgetId, "device-agent")).resolves.toEqual({
      platform: "ios",
      destinationUrl: iosUrl,
      iosUrl,
      androidUrl
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:4000/api/v1/public/app-download/${pageWidgetId}/scan`,
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({ "user-agent": "device-agent" })
      })
    );
    expect(fetchMock.mock.calls[0]?.[0]).not.toContain("destinationUrl");
    expect(fetchMock.mock.calls[0]?.[0]).not.toContain("platform=");
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty("body");
  });

  it("loads validated non-counting options with caching disabled", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ iosUrl, androidUrl }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicAppDownloadOptions(pageWidgetId)).resolves.toEqual({
      iosUrl,
      androidUrl
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:4000/api/v1/public/app-download/${pageWidgetId}/options`,
      expect.objectContaining({ cache: "no-store" })
    );
  });

  it.each([
    {
      platform: "ios",
      destinationUrl: "javascript:alert(1)",
      iosUrl,
      androidUrl
    },
    { iosUrl: "file:///private/app", androidUrl }
  ])("rejects unsafe or malformed successful payloads", async (payload) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(payload)));

    const operation =
      "platform" in payload
        ? getPublicAppDownloadScan(pageWidgetId)
        : getPublicAppDownloadOptions(pageWidgetId);
    await expect(operation).rejects.toBeInstanceOf(PublicApiError);
    await expect(operation).rejects.toMatchObject({ status: 502, statusText: "Invalid Response" });
  });
});
