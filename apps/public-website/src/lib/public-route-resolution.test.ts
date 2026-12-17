import { afterEach, describe, expect, it, vi } from "vitest";
import { probePublicRouteResolution } from "./public-route-resolution";
afterEach(() => vi.unstubAllGlobals());
describe("public route probe", () => {
  it("makes one no-store request for a decoded route including HEAD/prefetch callers", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          kind: "found",
          pathname: "/en/features",
          language: "en"
        })
      )
    );
    vi.stubGlobal("fetch", fetch);
    expect(await probePublicRouteResolution("http://api.test/api/v1", "/en/features")).toEqual({
      kind: "found",
      pathname: "/en/features",
      language: "en"
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[0])).toContain("/public/route-resolution?path=");
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
  });
  it.each([
    null,
    { kind: "missing", language: "xx" },
    { kind: "redirect", targetPath: "//attacker.test", statusCode: 301 },
    { kind: "redirect", targetPath: "/safe", statusCode: 200 },
    { kind: "found", pathname: "/en/x", language: "en", widgets: [] }
  ])("rejects malformed or unsafe payload %# without manufacturing missing", async (payload) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));
    expect(await probePublicRouteResolution("http://api.test/api/v1", "/x")).toBeNull();
  });
  it("lets the render path handle upstream outages instead of issuing a false 404", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await probePublicRouteResolution("http://api.test/api/v1", "/x")).toBeNull();
  });
});
