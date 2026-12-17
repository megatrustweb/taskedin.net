import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";

import nextConfig from "./next.config.mjs";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("builds Admin workspace imports from the monorepo source tree", () => {
  expect(nextConfig.transpilePackages).toContain("@taskedin/shared-types-validation");
  expect(nextConfig.turbopack?.root).toBe(repositoryRoot);
});

test("loads the root environment consistently for local production builds and starts", () => {
  const packageJson = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

  expect(packageJson.scripts.build).toContain("run-next-with-root-env.mjs next build");
  expect(packageJson.scripts.start).toContain("run-next-with-root-env.mjs next start");
  expect(packageJson.scripts.start).toContain("-p 3001");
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
