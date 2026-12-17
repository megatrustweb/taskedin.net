import { defineConfig } from "@playwright/test";

import baseConfig from "./playwright.config";

const publicPort = Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100);
const baseWebServers = Array.isArray(baseConfig.webServer)
  ? baseConfig.webServer
  : baseConfig.webServer
    ? [baseConfig.webServer]
    : [];

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  grep: /@production-motion/,
  grepInvert: undefined,
  testMatch: "**/public-home.spec.ts",
  webServer: baseWebServers
    .filter((server) => !server.command.includes("@taskedin/admin-dashboard"))
    .map((server) => ({
      ...server,
      ...(server.command.includes("@taskedin/public-website")
        ? {
            command: `corepack pnpm --filter @taskedin/public-website exec next start -p ${publicPort}`,
            env: { ...server.env, NODE_ENV: "production" }
          }
        : {}),
      reuseExistingServer: false
    })),
  workers: 1
});
