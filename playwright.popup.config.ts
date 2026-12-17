import { defineConfig } from "@playwright/test";

import baseConfig, { popupSpecPatterns } from "./playwright.config";

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  testIgnore: [],
  testMatch: popupSpecPatterns,
  workers: 1
});
