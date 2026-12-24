import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";
import { DOWNLOAD_LANGUAGE_COOKIE } from "./lib/download-language";
afterEach(() => vi.unstubAllGlobals());
function fixture(payload: unknown, method = "GET", headers: HeadersInit = {}) {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload)));
  vi.stubGlobal("fetch", fetch);
  const request = new NextRequest("http://localhost:3000/en/features?q=kept", { method, headers });
  return { fetch, request };
}
describe("document proxy single route decision", () => {
  it.each([
    ["/app-download?lang=en", "ar", "ar-EG", "en"],
    ["/app-download", "ar", "en-US", "ar"],
    ["/app-download/section/options", "en", "ar-EG", "en"],
    ["/app-download", "", "ar-EG;q=0.35,fr;q=0.9,en-GB;q=0.8", "en"],
    ["/app-download", "unknown", "en;q=0,ar-SA", "ar"],
    ["/app-download?lang=bad", "", "fr, de", "ar"],
    ["/app-download", "", "", "ar"]
  ])(
    "resolves %s using the request, session %s and device %s",
    async (path, saved, device, language) => {
      const request = new NextRequest("http://localhost:3000" + path, {
        headers: { "accept-language": device, cookie: DOWNLOAD_LANGUAGE_COOKIE + "=" + saved }
      });
      const response = await proxy(request);
      expect(response.headers.get("x-middleware-request-x-taskedin-language")).toBe(language);
    }
  );
  it.each(["GET", "HEAD"])(
    "makes exactly one probe for %s, including prefetch, and overwrites forged request context",
    async (method) => {
      const { fetch, request } = fixture(
        { kind: "found", pathname: "/en/features", language: "en" },
        method,
        {
          "next-router-prefetch": "1",
          "x-nonce": "forged",
          "x-taskedin-language": "ar",
          "x-taskedin-not-found-rewrite": "1",
          "x-taskedin-original-path": "/forged"
        }
      );
      const response = await proxy(request);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(String(fetch.mock.calls[0]?.[0])).toContain("/public/route-resolution?");
      expect(response.status).toBe(200);
      expect(response.headers.get("x-middleware-request-x-nonce")).not.toBe("forged");
      expect(response.headers.get("x-middleware-request-x-taskedin-language")).toBe("en");
      expect(response.headers.get("x-middleware-request-x-taskedin-not-found-rewrite")).toBeNull();
      expect(response.headers.get("x-middleware-request-x-taskedin-original-path")).toBe(
        "/en/features"
      );
    }
  );
  it("keeps fallback filter parameters and keeps managed redirect semantics distinct", async () => {
    const fallback = fixture({
      kind: "redirect",
      targetPath: "/ar/features",
      statusCode: 307,
      preserveSearch: true
    });
    expect((await proxy(fallback.request)).headers.get("location")).toBe(
      "http://localhost:3000/ar/features?q=kept"
    );
    const managed = fixture({ kind: "redirect", targetPath: "/pricing", statusCode: 308 });
    expect((await proxy(managed.request)).headers.get("location")).toBe(
      "http://localhost:3000/pricing"
    );
  });
  it("rewrites confirmed missing paths with a real404 and falls through on API failure", async () => {
    const missing = fixture({ kind: "missing", language: "en" });
    const response = await proxy(missing.request);
    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    const failed = fixture(null);
    failed.fetch.mockRejectedValueOnce(new Error("offline"));
    expect((await proxy(failed.request)).status).toBe(200);
  });
});
