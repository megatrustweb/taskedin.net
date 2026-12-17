import { describe, expect, it, vi } from "vitest";
import { ConfigService } from "@nestjs/config";
import { captchaForPolicy, captchaSetting, captchaStatus } from "./captcha-policy.js";
import { classifyPublicMutation } from "../../common/cache/public-content-mutation.js";

function config(on = false, keys = true) {
  return new ConfigService({
    CAPTCHA_PROVIDER: "turnstile",
    CAPTCHA_ENABLED: on ? "true" : "false",
    CAPTCHA_ACTION: "service_request",
    CAPTCHA_HOSTNAME: "site.example",
    CAPTCHA_SITE_KEY: "sample-public-key",
    CAPTCHA_SECRET_KEY: keys ? "sample-private-credential" : "",
    CAPTCHA_VERIFY_TIMEOUT_MS: 500
  });
}
describe("public service request protection", () => {
  it("permits local activation only when the full operator configuration exists", () => {
    expect(captchaSetting(config(), true)).toBe(true);
    expect(captchaStatus(config())).toEqual({ captchaMandated: false, captchaConfigured: true });
    expect(() => captchaSetting(config(false, false), true)).toThrow();
    expect(captchaSetting(config(false, false), false)).toBe(false);
  });
  it("honors mandatory verification without changing the stored optional setting", () => {
    const env = config(true),
      preference = vi.fn();
    expect(() => captchaSetting(env, false)).toThrow();
    expect(captchaSetting(env, true)).toBeUndefined();
    const verifier = captchaForPolicy(env, preference);
    expect(verifier.publicConfig).toEqual({
      action: "service_request",
      provider: "turnstile",
      siteKey: "sample-public-key"
    });
    expect(preference).not.toHaveBeenCalled();
  });
  it("rechecks optional activation every request and rejects untrusted provider results", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          action: "service_request",
          hostname: "unexpected.example"
        })
      )
    );
    vi.stubGlobal("fetch", fetcher);
    try {
      const verifier = captchaForPolicy(config(), read);
      expect((await verifier.resolve!()).enabled).toBe(false);
      expect(await verifier.verify({ token: "test-token" })).toEqual({ status: "rejected" });
      expect((await verifier.resolve!()).enabled).toBe(false);
      expect(fetcher).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("never bypasses verification when optional credentials disappear", async () => {
    const verifier = captchaForPolicy(config(false, false), async () => true);
    expect((await verifier.resolve!()).publicConfig).toEqual({ provider: "unavailable" });
    expect(await verifier.verify({ token: "test" })).toEqual({ status: "unavailable" });
  });
  it("refreshes cached pages after a policy change and excludes unrelated security operations", () => {
    expect(classifyPublicMutation("POST", "/api/v1/system/security/policy")).toMatchObject({
      scope: "settings",
      shellScopes: ["settings"]
    });
    expect(classifyPublicMutation("POST", "/api/v1/system/security/sessions")).toBeNull();
  });
});
