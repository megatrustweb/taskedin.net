import { describe, expect, it, vi } from "vitest";
import { TurnstileCaptchaVerifier } from "./turnstile-captcha-verifier.js";

const config = {
  action: "service_request",
  hostname: "www.taskedin.example",
  secretKey: "turnstile-secret",
  siteKey: "public-site-key",
  timeoutMs: 50
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status
  });
}

describe("TurnstileCaptchaVerifier", () => {
  it("verifies a matching token without exposing the provider response", async () => {
    const providerFetch = vi.fn().mockResolvedValue(
      response({
        action: config.action,
        hostname: config.hostname,
        success: true
      })
    );
    const verifier = new TurnstileCaptchaVerifier(config, providerFetch);

    await expect(
      verifier.verify({ remoteIp: "203.0.113.10", token: "valid-token" })
    ).resolves.toEqual({ status: "verified" });

    expect(providerFetch).toHaveBeenCalledOnce();
    const [url, init] = providerFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init.method).toBe("POST");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = new URLSearchParams(String(init.body));
    expect(body.get("secret")).toBe(config.secretKey);
    expect(body.get("response")).toBe("valid-token");
    expect(body.get("remoteip")).toBe("203.0.113.10");
  });

  it.each([
    { label: "rejected token", providerBody: { success: false } },
    {
      label: "action mismatch",
      providerBody: { action: "other_action", hostname: config.hostname, success: true }
    },
    {
      label: "hostname mismatch",
      providerBody: { action: config.action, hostname: "attacker.example", success: true }
    }
  ])("rejects a $label", async ({ providerBody }) => {
    const verifier = new TurnstileCaptchaVerifier(
      config,
      vi.fn().mockResolvedValue(response(providerBody))
    );

    await expect(verifier.verify({ token: "token" })).resolves.toEqual({ status: "rejected" });
  });

  it.each([
    ["malformed response", response({ success: "yes" })],
    ["non-success HTTP response", response({ message: "failure" }, 502)]
  ])("fails closed for a %s", async (_name, providerResponse) => {
    const verifier = new TurnstileCaptchaVerifier(
      config,
      vi.fn().mockResolvedValue(providerResponse)
    );

    await expect(verifier.verify({ token: "token" })).resolves.toEqual({ status: "unavailable" });
  });

  it("fails closed when the provider request fails", async () => {
    const verifier = new TurnstileCaptchaVerifier(
      config,
      vi.fn().mockRejectedValue(new Error("provider diagnostics must stay private"))
    );

    await expect(verifier.verify({ token: "token" })).resolves.toEqual({ status: "unavailable" });
  });

  it("aborts a provider request that exceeds the configured timeout", async () => {
    const providerFetch = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError"))
        );
      });
    });
    const verifier = new TurnstileCaptchaVerifier({ ...config, timeoutMs: 1 }, providerFetch);

    await expect(verifier.verify({ token: "token" })).resolves.toEqual({ status: "unavailable" });
    expect((providerFetch.mock.calls[0]?.[1] as RequestInit).signal?.aborted).toBe(true);
  });
});
