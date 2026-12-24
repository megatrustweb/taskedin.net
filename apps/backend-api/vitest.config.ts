import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@taskedin/odoo": new URL("../../packages/integrations/odoo/src/index.ts", import.meta.url)
        .pathname,
      "@taskedin/cms-page-builder-engine": new URL(
        "../../packages/cms-page-builder-engine/src/index.ts",
        import.meta.url
      ).pathname,
      "@taskedin/shared-types-validation": new URL(
        "../../packages/shared-types-validation/src/index.ts",
        import.meta.url
      ).pathname
    }
  },
  test: {
    environment: "node"
  }
});
