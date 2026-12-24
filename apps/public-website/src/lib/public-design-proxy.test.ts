import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "../proxy";

const asset = "/uploads/public-design/" + "a".repeat(64) + ".png";
const target = "http://localhost:9000/test-bucket";
const admin = "http://localhost:3001";

function get(path = asset, method = "GET", headers: HeadersInit = {}) {
  return proxy(new NextRequest("http://localhost:3000" + path, { method, headers }));
}

describe("local public artwork served from object storage", () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "local");
    vi.stubEnv("S3_ENDPOINT", "http://localhost:9000");
    vi.stubEnv("S3_BUCKET", "test-bucket");
    vi.stubEnv("MEDIA_PROXY_TARGET", target);
    vi.stubEnv("CORS_ORIGINS", "http://localhost:3000, " + admin);
    vi.stubGlobal("fetch", upstream);
  });

  afterEach(() => {
    upstream.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps the artwork branch separate from API, documents and other uploads", () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });
    expect(matches(asset)).toBe(true);
    expect(matches(asset.replace(".png", "/team-board.png"))).toBe(true);
    expect(matches("/en/features")).toBe(true);
    expect(matches("/uploads/media/report.pdf")).toBe(false);
    expect(matches("/api/v1/media")).toBe(false);
    expect(matches("/uploads/public-design/folder/image.png")).toBe(false);
  });

  it.each([
    ["GET", asset],
    ["HEAD", asset],
    ["GET", asset.replace(".png", "/team-board.png")]
  ])("streams a public %s for %s with no credentials or internal headers", async (method, path) => {
    upstream.mockResolvedValueOnce(
      new Response(method === "HEAD" ? null : "png", {
        headers: {
          "content-type": "image/png",
          "content-length": "3",
          "set-cookie": "untrusted=1",
          "x-amz-request-id": "private"
        }
      })
    );
    const response = await get(path, method, {
      cookie: "private=1",
      authorization: "private",
      origin: admin
    });
    expect(upstream).toHaveBeenCalledOnce();
    const [url, init] = upstream.mock.calls[0]!;
    expect(String(url)).toBe(target + asset.slice("/uploads".length));
    expect(init).toMatchObject({ method, redirect: "error", cache: "no-store" });
    expect(new Headers(init?.headers).has("cookie")).toBe(false);
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
    expect(response.status).toBe(200);
    expect(response.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("access-control-allow-origin")).toBe(admin);
    expect(response.headers.has("access-control-allow-credentials")).toBe(false);
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(response.headers.has("x-amz-request-id")).toBe(false);
    expect(await response.text()).toBe(method === "HEAD" ? "" : "png");
  });

  it("revalidates without granting arbitrary origins access", async () => {
    upstream.mockResolvedValueOnce(new Response(null, { status: 304, headers: { etag: '"a"' } }));
    const response = await get(asset, "GET", {
      "if-none-match": '"a"',
      origin: "https://untrusted.invalid"
    });
    expect(new Headers(upstream.mock.calls[0]?.[1]?.headers).get("if-none-match")).toBe('"a"');
    expect(response.status).toBe(304);
    expect(response.headers.get("etag")).toBe('"a"');
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
    expect(response.headers.get("vary")).toContain("Origin");
  });

  it("leaves unversioned files, queries and non-local configurations on existing rewrites", async () => {
    for (const path of [asset + "?v=2", asset + ".html", "/uploads/public-design/b.png"]) {
      expect((await get(path)).headers.has("x-middleware-next")).toBe(true);
    }
    expect((await get(asset, "POST")).headers.has("x-middleware-next")).toBe(true);
    const range = await get(asset, "GET", { range: "bytes=1-2" });
    expect(range.headers.has("x-middleware-next")).toBe(true);
    vi.stubEnv("APP_ENV", "staging");
    expect((await get()).headers.has("x-middleware-next")).toBe(true);
    vi.stubEnv("APP_ENV", "local");
    vi.stubEnv("MEDIA_PROXY_TARGET", "https://other.invalid/test-bucket");
    expect((await get()).headers.has("x-middleware-next")).toBe(true);
    vi.stubEnv("S3_ENDPOINT", "https://other.invalid");
    expect((await get()).headers.has("x-middleware-next")).toBe(true);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("returns bounded errors without caching storage failures or non-image content", async () => {
    upstream
      .mockResolvedValueOnce(new Response("private", { status: 404 }))
      .mockResolvedValueOnce(new Response("private", { headers: { "content-type": "text/html" } }))
      .mockResolvedValueOnce(
        new Response("private", {
          headers: { "content-type": "image/png", "content-length": "90000000" }
        })
      )
      .mockRejectedValueOnce(new Error("redirect"));
    for (const status of [404, 502, 502, 502]) {
      const response = await get();
      expect(response.status).toBe(status);
      expect(await response.text()).toBe("");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.has("cross-origin-resource-policy")).toBe(false);
    }
  });
});
