import { defineConfig, devices } from "@playwright/test";

import baseConfig from "./playwright.config";

export const customCodeSpecPatterns = [
  "**/custom-code-block.spec.ts",
  "**/custom-code-block-accessibility.spec.ts"
];

const publicPort = Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100);
const baseWebServers = Array.isArray(baseConfig.webServer)
  ? baseConfig.webServer
  : baseConfig.webServer
    ? [baseConfig.webServer]
    : [];

export const customCodeWebServers = baseWebServers.map((server) =>
  server.command.includes("@taskedin/public-website")
    ? {
        ...server,
        command: `corepack pnpm --filter @taskedin/public-website build && corepack pnpm --filter @taskedin/public-website exec next start --hostname 0.0.0.0 --port ${publicPort}`,
        env: { ...server.env, NODE_ENV: "production" },
        timeout: 180_000
      }
    : server
);

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } }
  ],
  testIgnore: [],
  testMatch: customCodeSpecPatterns,
  timeout: 180_000,
  webServer: customCodeWebServers,
  workers: 1
});
