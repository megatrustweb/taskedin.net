import { defineConfig, devices } from "@playwright/test";
import { findRootEnvironmentPath } from "./infrastructure/scripts/root-environment-path.mjs";

if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
  const environmentPath = findRootEnvironmentPath(process.cwd());
  if (!environmentPath) {
    throw new Error("No repository .env file is available for Playwright.");
  }
  process.loadEnvFile(environmentPath);
}

const publicPort = Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100);
const adminPort = Number(process.env.PLAYWRIGHT_ADMIN_PORT ?? 3101);
const backendPort = Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100);
const reuseExistingServer = process.env.PLAYWRIGHT_REUSE_EXISTING_SERVER === "true";
const previewOrigins = {
  ADMIN_SITE_URL: `http://localhost:${adminPort}`,
  PUBLIC_SITE_URL: `http://localhost:${publicPort}`,
  APP_ENV: "test"
};
const publicRevalidationInternalUrl = `http://localhost:${publicPort}/api/internal/public-revalidate`;
const publicRevalidationHmacSecret =
  "706c61797772696768742d7075626c69632d726576616c69646174696f6e2d7631";
export const popupSpecPatterns = [
  "**/public-popup.spec.ts",
  "**/admin-popups.spec.ts",
  "**/admin-popup-leads.spec.ts",
  "**/public-popup-accessibility.spec.ts"
];

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: popupSpecPatterns,
  fullyParallel: true,
  grepInvert: process.env.CI ? /@production-motion/ : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 45_000,
  expect: { timeout: 7_500 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${publicPort}`,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure"
  },
  webServer: [
    {
      command: "corepack pnpm --filter @taskedin/backend-api exec tsx src/main.ts",
      env: {
        CAPTCHA_ENABLED: "false",
        CAPTCHA_SECRET_KEY: "playwright-disabled-captcha-secret-key",
        CORS_ORIGINS: `http://localhost:${publicPort},http://localhost:${adminPort}`,
        PASSWORD_RESET_TOKEN_SECRET:
          "playwright-password-reset-token-secret-at-least-32-characters",
        PORT: String(backendPort),
        PUBLIC_REVALIDATION_ENABLED: "true",
        PUBLIC_REVALIDATION_HMAC_SECRET: publicRevalidationHmacSecret,
        PUBLIC_REVALIDATION_INTERNAL_URL: publicRevalidationInternalUrl,
        RATE_LIMIT_LIMIT: "100000"
      },
      reuseExistingServer,
      timeout: 120_000,
      url: `http://localhost:${backendPort}/api/v1/health`
    },
    {
      command: `corepack pnpm --filter @taskedin/public-website exec next dev -p ${publicPort}`,
      env: {
        ...previewOrigins,
        API_INTERNAL_BASE_URL: `http://localhost:${backendPort}/api/v1`,
        API_PROXY_TARGET: `http://localhost:${backendPort}`,
        MEDIA_PROXY_TARGET: `http://localhost:${backendPort}/uploads`,
        NEXT_PUBLIC_API_BASE_URL: "/api/v1",
        PUBLIC_REVALIDATION_ENABLED: "true",
        PUBLIC_REVALIDATION_HMAC_SECRET: publicRevalidationHmacSecret,
        PUBLIC_REVALIDATION_INTERNAL_URL: publicRevalidationInternalUrl
      },
      reuseExistingServer,
      timeout: 120_000,
      url: `http://localhost:${publicPort}`
    },
    {
      command: `corepack pnpm --filter @taskedin/admin-dashboard exec next dev -p ${adminPort}`,
      env: {
        ...previewOrigins,
        API_PROXY_TARGET: `http://localhost:${backendPort}`,
        MEDIA_PROXY_TARGET: `http://localhost:${backendPort}/uploads`,
        NEXT_PUBLIC_API_BASE_URL: "/api/v1",
        NEXT_PUBLIC_PUBLIC_SITE_URL: `http://localhost:${publicPort}`
      },
      reuseExistingServer,
      timeout: 120_000,
      url: `http://localhost:${adminPort}/login`
    }
  ]
});
