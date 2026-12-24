import { afterEach, expect, test, vi } from "vitest";

import nextConfig from "./next.config.mjs";

test("keeps public-site CSS in cacheable extracted assets", () => {
  expect(nextConfig.experimental?.inlineCss ?? false).toBe(false);
});

test("removes framework disclosure and provides direct-origin baseline headers", async () => {
  expect(nextConfig.poweredByHeader).toBe(false);
  expect(nextConfig.headers).toBeTypeOf("function");
  const rules = await nextConfig.headers();
  const baseline = rules.find((rule) => rule.source === "/:path*");
  const headers = Object.fromEntries(baseline.headers.map(({ key, value }) => [key, value]));

  expect(headers).toMatchObject({
    "Permissions-Policy":
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff"
  });
  expect(headers).not.toHaveProperty("Strict-Transport-Security");
  expect(headers).not.toHaveProperty("X-Frame-Options");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("allows explicitly configured LAN origins to load development resources", async () => {
  vi.stubEnv("NEXT_ALLOWED_DEV_ORIGINS", "devbox.local, 192.0.2.10, devbox.local");
  vi.resetModules();

  const { default: configuredNextConfig } = await import("./next.config.mjs");

  expect(configuredNextConfig.allowedDevOrigins).toEqual(["devbox.local", "192.0.2.10"]);
});

test("proxies browser API and media requests through the public-site origin", async () => {
  vi.stubEnv("API_PROXY_TARGET", "http://127.0.0.1:4000");
  vi.stubEnv("MEDIA_PROXY_TARGET", "http://127.0.0.1:9000/taskedin-dev");
  vi.resetModules();

  const { default: configuredNextConfig } = await import("./next.config.mjs");

  expect(configuredNextConfig.rewrites).toBeTypeOf("function");
  if (!configuredNextConfig.rewrites) return;
  await expect(configuredNextConfig.rewrites()).resolves.toEqual([
    {
      source: "/api/v1/:path*",
      destination: "http://127.0.0.1:4000/api/v1/:path*"
    },
    {
      source: expect.stringMatching(/^\/uploads\/public-design\/:key\(/),
      destination: "http://127.0.0.1:9000/taskedin-dev/public-design/:key.:ext"
    },
    {
      source: expect.stringMatching(/^\/uploads\/media\/:key\(/),
      destination: "http://127.0.0.1:9000/taskedin-dev/media/:key.:ext"
    },
    {
      source: "/uploads/:path*",
      destination: "http://127.0.0.1:9000/taskedin-dev/:path*"
    }
  ]);
});
