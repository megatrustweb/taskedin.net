import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

function request(headers?: HeadersInit) {
  return new NextRequest("https://admin.example.invalid/login", { headers });
}

function nonceFromPolicy(policy: string) {
  return policy.match(/'nonce-([A-Za-z0-9_-]+)'/u)?.[1];
}

describe("Admin document proxy security", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sets a fresh nonce policy on both sides of the Next render boundary", () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("PUBLIC_SITE_URL", "https://public.example.invalid");
    const first = proxy(request());
    const second = proxy(request());
    const firstPolicy = first.headers.get("content-security-policy") ?? "";
    const firstNonce = nonceFromPolicy(firstPolicy);

    expect(firstNonce).toBeTruthy();
    expect(second.headers.get("content-security-policy")).not.toContain(`'nonce-${firstNonce}'`);
    expect(first.headers.get("x-middleware-request-x-nonce")).toBe(firstNonce);
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(firstPolicy);
    expect(first.headers.get("x-nonce")).toBeNull();
    expect(firstPolicy.match(/script-src [^;]+/u)?.[0]).not.toContain("'unsafe-inline'");
    expect(firstPolicy).toContain("frame-src 'self' https://public.example.invalid");
  });

  it("overwrites an incoming nonce and CSP instead of trusting the browser", () => {
    vi.stubEnv("APP_ENV", "staging");
    const response = proxy(
      request({
        "content-security-policy": "script-src *",
        "x-nonce": "attacker-controlled"
      })
    );

    expect(response.headers.get("content-security-policy")).not.toContain("script-src *");
    expect(response.headers.get("x-middleware-request-x-nonce")).not.toBe("attacker-controlled");
  });
});
