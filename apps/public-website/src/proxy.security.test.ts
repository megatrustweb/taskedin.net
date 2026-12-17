import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "./proxy";
import { PUBLIC_STYLE_ASSETS } from "./lib/public-style-assets.generated";

function request(pathname = "/", headers?: HeadersInit) {
  return new NextRequest(`https://public.example.invalid${pathname}`, {
    headers,
    method: "HEAD"
  });
}

function nonceFromPolicy(policy: string) {
  return policy.match(/'nonce-([A-Za-z0-9_-]+)'/u)?.[1];
}

describe("public document proxy security", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["/", "ar", false, true],
    ["/en", "en", false, true],
    ["/ar", "ar", false, true],
    ["/en", "en", true, false],
    ["/pricing", "ar", false, false]
  ] as const)(
    "only hints Home CSS on document visits to %s (RSC %s %s)",
    async (pathname, language, rsc, expected) => {
      vi.stubGlobal("fetch", async () => Response.json({ kind: "found", pathname, language }));
      const headers = new Headers({ accept: "text/html" });
      if (rsc) headers.set("RSC", "1");
      const response = await proxy(
        new NextRequest("http://localhost:3000" + pathname, { headers })
      );
      const link = response.headers.get("link");
      if (expected)
        expect(link).toBe(
          `<${PUBLIC_STYLE_ASSETS.home}>; rel=preload; as=style; fetchpriority=high`
        );
      else expect(link).toBeNull();
    }
  );

  it("uses one fresh nonce in the request and response policies", async () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("ADMIN_SITE_URL", "https://admin.example.invalid");
    const first = await proxy(request());
    const second = await proxy(request());
    const firstPolicy = first.headers.get("content-security-policy") ?? "";
    const secondPolicy = second.headers.get("content-security-policy") ?? "";
    const firstNonce = nonceFromPolicy(firstPolicy);

    expect(firstNonce).toBeTruthy();
    expect(secondPolicy).not.toContain(`'nonce-${firstNonce}'`);
    expect(first.headers.get("x-middleware-request-x-nonce")).toBe(firstNonce);
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(firstPolicy);
    expect(first.headers.get("x-nonce")).toBeNull();
    expect(firstPolicy.match(/script-src [^;]+/u)?.[0]).not.toContain("'unsafe-inline'");
  });

  it("overwrites spoofed security context and permits only exact Admin Preview framing", async () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("ADMIN_SITE_URL", "https://admin.example.invalid");
    const response = await proxy(
      request("/admin-preview", {
        "content-security-policy": "script-src *",
        "x-nonce": "attacker-controlled"
      })
    );
    const policy = response.headers.get("content-security-policy") ?? "";

    expect(policy).toContain("frame-ancestors https://admin.example.invalid");
    expect(policy).not.toContain("script-src *");
    expect(response.headers.get("x-middleware-request-x-nonce")).not.toBe("attacker-controlled");
  });

  it("leaves the isolated Custom Code document outside the page nonce proxy", () => {
    expect(config.matcher[0]).toContain("__sandbox");
  });
});
