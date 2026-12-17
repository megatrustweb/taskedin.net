import { describe, expect, it } from "vitest";

import {
  createDocumentSecurityContext,
  type DocumentSecurityContextOptions
} from "./document-security.ts";

const nonce = "0123456789abcdef0123456789abcdef";

function policyFor(overrides: Partial<DocumentSecurityContextOptions> = {}) {
  return createDocumentSecurityContext({
    adminSiteUrl: "https://admin.example.invalid",
    deploymentEnvironment: "staging",
    nonce,
    pathname: "/",
    publicSiteUrl: "https://public.example.invalid",
    target: "public",
    ...overrides
  }).contentSecurityPolicy;
}

function directive(policy: string, name: string) {
  return policy
    .split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${name} `));
}

describe("document security context", () => {
  it("creates a fresh unpredictable nonce for each response", () => {
    const first = createDocumentSecurityContext({
      deploymentEnvironment: "production",
      pathname: "/",
      target: "public"
    });
    const second = createDocumentSecurityContext({
      deploymentEnvironment: "production",
      pathname: "/",
      target: "public"
    });

    expect(first.nonce).toMatch(/^[A-Za-z0-9_-]{32,}$/u);
    expect(second.nonce).toMatch(/^[A-Za-z0-9_-]{32,}$/u);
    expect(second.nonce).not.toBe(first.nonce);
  });

  it("permits only nonce-trusted scripts without unsafe-inline in production", () => {
    const scriptSource = directive(policyFor(), "script-src");

    expect(scriptSource).toContain(`'nonce-${nonce}'`);
    expect(scriptSource).toContain("'strict-dynamic'");
    expect(scriptSource).toContain("https://www.googletagmanager.com");
    expect(scriptSource).toContain("https://challenges.cloudflare.com");
    expect(scriptSource).not.toContain("'unsafe-inline'");
    expect(scriptSource).not.toContain("'unsafe-eval'");
    expect(directive(policyFor(), "script-src-attr")).toBe("script-src-attr 'none'");
  });

  it("adds unsafe-eval only for local Next development tooling", () => {
    const scriptSource = directive(
      policyFor({ deploymentEnvironment: "development" }),
      "script-src"
    );

    expect(scriptSource).toContain("'unsafe-eval'");
    expect(scriptSource).not.toContain("'unsafe-inline'");
  });

  it("keeps public documents unframeable except the exact Admin Preview route", () => {
    expect(directive(policyFor(), "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policyFor({ pathname: "/admin-preview" }), "frame-ancestors")).toBe(
      "frame-ancestors https://admin.example.invalid"
    );
    expect(
      directive(
        policyFor({
          adminSiteUrl: "https://admin.example.invalid/path",
          pathname: "/admin-preview"
        }),
        "frame-ancestors"
      )
    ).toBe("frame-ancestors 'none'");
  });

  it("keeps Admin framing limited to the exact public website origin", () => {
    expect(directive(policyFor({ target: "admin" }), "frame-ancestors")).toBe(
      "frame-ancestors 'none'"
    );
    expect(directive(policyFor({ target: "admin" }), "frame-src")).toBe(
      "frame-src 'self' https://public.example.invalid"
    );
    expect(
      directive(
        policyFor({ publicSiteUrl: "https://public.example.invalid/path", target: "admin" }),
        "frame-src"
      )
    ).toBe("frame-src 'self'");
  });

  it("supports an explicit HTTP preview origin only in local development", () => {
    expect(
      directive(
        policyFor({
          deploymentEnvironment: "local",
          publicSiteUrl: "http://192.168.1.27:3000",
          target: "admin"
        }),
        "frame-src"
      )
    ).toBe("frame-src 'self' http://192.168.1.27:3000");
    expect(
      directive(
        policyFor({ publicSiteUrl: "http://192.168.1.27:3000", target: "admin" }),
        "frame-src"
      )
    ).toBe("frame-src 'self'");
  });

  it("allows the public CAPTCHA and analytics origins without widening Admin", () => {
    const publicPolicy = policyFor();
    const adminPolicy = policyFor({ target: "admin" });

    expect(directive(publicPolicy, "connect-src")).toContain("https://challenges.cloudflare.com");
    expect(directive(publicPolicy, "frame-src")).toBe(
      "frame-src 'self' https://challenges.cloudflare.com"
    );
    expect(directive(adminPolicy, "connect-src")).toBe("connect-src 'self'");
    expect(directive(adminPolicy, "script-src")).not.toContain("https://www.googletagmanager.com");
  });

  describe("local preview requests", () => {
    const local = {
      adminSiteUrl: "http://192.168.1.27:3001",
      publicSiteUrl: "http://192.168.1.27:3000",
      deploymentEnvironment: "local"
    };

    it.each(["localhost", "127.0.0.1", "[::1]", "192.168.1.27"])(
      "pairs only %s with its peer",
      (host) => {
        const admin = policyFor({ ...local, requestHost: host + ":3001", target: "admin" });
        const site = { ...local, requestHost: host + ":3000" };
        expect(directive(admin, "frame-src")).toBe("frame-src 'self' http://" + host + ":3000");
        expect(directive(admin, "frame-ancestors")).toBe("frame-ancestors 'none'");
        expect(directive(policyFor(site), "frame-ancestors")).toBe("frame-ancestors 'none'");
        expect(
          directive(policyFor({ ...site, pathname: "/admin-preview" }), "frame-ancestors")
        ).toBe("frame-ancestors http://" + host + ":3001");
      }
    );

    it.each([
      "localhost:3000",
      "localhost:9001",
      "localhost.example:3001",
      "localhost:3001, other",
      "other:3001"
    ])("does not reflect %s", (requestHost) => {
      expect(directive(policyFor({ ...local, target: "admin", requestHost }), "frame-src")).toBe(
        "frame-src 'self' " + local.publicSiteUrl
      );
    });

    it.each(["staging", "production"])(
      "keeps %s strict even for a loopback Host",
      (deploymentEnvironment) => {
        const target = {
          deploymentEnvironment,
          requestHost: "localhost:3001",
          target: "admin" as const
        };
        expect(directive(policyFor({ ...local, ...target }), "frame-src")).toBe("frame-src 'self'");
        expect(directive(policyFor(target), "frame-src")).toBe(
          "frame-src 'self' https://public.example.invalid"
        );
      }
    );
  });

  it("rejects caller-supplied malformed nonces", () => {
    expect(() => policyFor({ nonce: "bad nonce'; script-src *" })).toThrow(/nonce/iu);
  });

  it("keeps the per-response policy within a one-kibibyte header budget", () => {
    expect(new TextEncoder().encode(policyFor()).byteLength).toBeLessThanOrEqual(1_024);
    expect(new TextEncoder().encode(policyFor({ target: "admin" })).byteLength).toBeLessThanOrEqual(
      1_024
    );
  });
});
