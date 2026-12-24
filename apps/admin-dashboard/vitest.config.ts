import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  oxc: {
    jsx: { runtime: "automatic" }
  },
  resolve: {
    alias: {
      "@taskedin/shared-types-validation/public-widget-presentation-values": new URL(
        "../../packages/shared-types-validation/src/public-widget-presentation-values.ts",
        import.meta.url
      ).pathname,
      "@taskedin/shared-types-validation/block-icons": new URL(
        "../../packages/shared-types-validation/src/block-icons.ts",
        import.meta.url
      ).pathname,
      "@taskedin/shared-types-validation/section-background": new URL(
        "../../packages/shared-types-validation/src/section-background.ts",
        import.meta.url
      ).pathname,
      "@taskedin/shared-types-validation/public-site-identity": new URL(
        "../../packages/shared-types-validation/src/public-site-identity.ts",
        import.meta.url
      ).pathname,
      "@taskedin/shared-types-validation": new URL(
        "../../packages/shared-types-validation/src/index.ts",
        import.meta.url
      ).pathname
    }
  },
  test: {
    environment: "node",
    exclude: [...configDefaults.exclude, "api-proxy-config.test.mjs"]
  }
});
