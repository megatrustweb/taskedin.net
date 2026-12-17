import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ scan: vi.fn() }));

vi.mock("../../../lib/api-client", () => {
  class PublicApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly statusText: string
    ) {
      super(message);
    }
  }
  return { getPublicAppDownloadScan: mocks.scan, PublicApiError };
});

import { PublicApiError } from "../../../lib/api-client";
import { GET } from "./route";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";

function request(query = "") {
  return new Request(`https://taskedin.example/app-download/${pageWidgetId}${query}`, {
    headers: { "user-agent": "device-agent" }
  });
}

const context = { params: Promise.resolve({ pageWidgetId }) };

function expectPrivateUnindexed(response: Response) {
  expect(response.status).toBe(302);
  expect(response.headers.get("cache-control")).toBe("no-store, private");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
}

describe("tracked app download Route Handler", () => {
  beforeEach(() => mocks.scan.mockReset());

  it.each([
    ["ios", iosUrl],
    ["android", androidUrl]
  ])(
    "redirects %s devices to the backend-managed destination",
    async (platform, destinationUrl) => {
      mocks.scan.mockResolvedValue({ platform, destinationUrl, iosUrl, androidUrl });

      const response = await GET(request("?url=https://attacker.example&platform=other"), context);

      expectPrivateUnindexed(response);
      expect(response.headers.get("location")).toBe(destinationUrl);
      expect(response.headers.get("location")).not.toContain("attacker.example");
      expect(mocks.scan).toHaveBeenCalledWith(pageWidgetId, "device-agent");
    }
  );

  it("redirects unknown devices to the internal non-counting chooser with a proxy-safe relative location", async () => {
    mocks.scan.mockResolvedValue({ platform: "other", destinationUrl: null, iosUrl, androidUrl });

    const response = await GET(
      new Request(`http://0.0.0.0:3000/app-download/${pageWidgetId}`, {
        headers: { "user-agent": "device-agent" }
      }),
      context
    );

    expectPrivateUnindexed(response);
    expect(response.headers.get("location")).toBe(`/app-download/${pageWidgetId}/options`);
  });

  it("preserves backend not-found while mapping other failures to unavailable", async () => {
    mocks.scan.mockRejectedValueOnce(new PublicApiError("missing", 404, "Not Found"));
    const missing = await GET(request(), context);
    mocks.scan.mockRejectedValueOnce(new PublicApiError("failed", 503, "Unavailable"));
    const unavailable = await GET(request(), context);

    expect(missing.status).toBe(404);
    expect(unavailable.status).toBe(503);
    for (const response of [missing, unavailable]) {
      expect(response.headers.get("cache-control")).toBe("no-store, private");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      const body = await response.text();
      expect(body).not.toContain(iosUrl);
      expect(body).not.toContain(androidUrl);
    }
  });

  it("fails closed when a mobile response has no destination", async () => {
    mocks.scan.mockResolvedValue({ platform: "ios", destinationUrl: null, iosUrl, androidUrl });

    const response = await GET(request(), context);

    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
  });
});
