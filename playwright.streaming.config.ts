import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PUBLIC_STREAMING_FIXTURE_PORT ?? 3300);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid fixture port");
const url = `http://127.0.0.1:${port}`;
process.env.PUBLIC_STREAMING_FIXTURE_URL = url;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/public-home-streaming.spec.ts",
  workers: 1,
  timeout: 20000,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL: url },
  webServer: {
    command: "node infrastructure/scripts/public-streaming-fixture.mjs",
    url,
    reuseExistingServer: false,
    timeout: 180000
  }
});
