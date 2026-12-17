import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@taskedin/shared-types-validation": new URL(
        "../shared-types-validation/src/index.ts",
        import.meta.url
      ).pathname
    }
  },
  test: {
    environment: "node"
  }
});
