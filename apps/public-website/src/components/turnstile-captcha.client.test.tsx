import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TurnstileCaptcha } from "./turnstile-captcha.client";

describe("TurnstileCaptcha", () => {
  it("keeps the provider script out of server HTML", () => {
    const markup = renderToStaticMarkup(
      <TurnstileCaptcha
        action="service_request"
        onTokenChange={vi.fn()}
        resetVersion={0}
        siteKey="public-key"
      />
    );

    expect(markup).toContain('data-turnstile-captcha="pending"');
    expect(markup).not.toContain("<script");
    expect(markup).not.toContain("challenges.cloudflare.com");
  });

  it("loads explicitly only after the mount approaches the viewport", () => {
    const source = readFileSync(new URL("./turnstile-captcha.client.tsx", import.meta.url), "utf8");

    expect(source).toContain("IntersectionObserver");
    expect(source).toContain('rootMargin: "320px"');
    expect(source).toContain('document.createElement("script")');
    expect(source).toContain("render=explicit");
    expect(source).toMatch(
      /IntersectionObserver\([\s\S]*entry\.isIntersecting[\s\S]*renderChallenge/
    );
  });
});
