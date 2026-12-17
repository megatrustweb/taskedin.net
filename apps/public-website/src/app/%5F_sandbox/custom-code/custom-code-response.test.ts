import { customCodeContentSecurityPolicy } from "@taskedin/cms-page-builder-engine";
import { describe, expect, it } from "vitest";

import { customCodeDocumentResponse, customCodeFailureResponse } from "./custom-code-response";

const nonce = "0123456789abcdef0123456789abcdef";
const permissionsPolicy =
  "accelerometer=(), ambient-light-sensor=(), autoplay=(), battery=(), camera=(), clipboard-read=(), clipboard-write=(), display-capture=(), document-domain=(), encrypted-media=(), fullscreen=(), gamepad=(), geolocation=(), gyroscope=(), hid=(), identity-credentials-get=(), idle-detection=(), local-fonts=(), magnetometer=(), microphone=(), midi=(), otp-credentials=(), payment=(), picture-in-picture=(), publickey-credentials-create=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), speaker-selection=(), storage-access=(), usb=(), web-share=(), window-management=(), xr-spatial-tracking=()";

function expectHardened(response: Response) {
  expect(Object.fromEntries(response.headers.entries())).toMatchObject({
    "cache-control": "no-store, private",
    "content-security-policy": customCodeContentSecurityPolicy(nonce),
    "content-type": "text/html; charset=utf-8",
    "cross-origin-resource-policy": "same-origin",
    "permissions-policy": permissionsPolicy,
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "x-frame-options": "SAMEORIGIN",
    "x-robots-tag": "noindex, nofollow, noarchive"
  });
}

describe("custom-code document responses", () => {
  it("pins every security header and the exact nonce CSP", async () => {
    const response = customCodeDocumentResponse("<!doctype html><title>Safe</title>", nonce);

    expect(response.status).toBe(200);
    expectHardened(response);
    expect(await response.text()).toBe("<!doctype html><title>Safe</title>");
    expect(response.headers.get("content-security-policy")).not.toContain("allow-same-origin");
    expect(response.headers.get("content-security-policy")).not.toContain("connect-src *");
  });

  it.each([
    [404, "ar", "المحتوى المخصص غير موجود"],
    [404, "en", "Custom content not found"],
    [503, "ar", "المحتوى المخصص غير متاح مؤقتًا"],
    [503, "en", "Custom content is temporarily unavailable"]
  ] as const)("returns a localized inert %s document for %s", async (status, language, title) => {
    const response = customCodeFailureResponse(status, language, nonce);
    const body = await response.text();

    expect(response.status).toBe(status);
    expectHardened(response);
    expect(body).toContain(`<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`);
    expect(body).toContain(title);
    expect(body).not.toContain("<script");
    expect(body).not.toContain("http://");
    expect(body).not.toContain("https://");
    expect(body).not.toContain("allow-same-origin");
  });

  it("does not echo failure detail or authored source", async () => {
    const secret = "AUTHOR_SOURCE_SHOULD_NOT_LEAK";
    const response = customCodeFailureResponse(503, "en", nonce);

    expect(await response.text()).not.toContain(secret);
    expect(JSON.stringify(Object.fromEntries(response.headers.entries()))).not.toContain(secret);
  });
});
