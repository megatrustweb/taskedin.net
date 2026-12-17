import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: {
    jsx: { runtime: "automatic" }
  },
  resolve: {
    alias: [
      {
        find: /^@taskedin\/shared-types-validation\/(.+)$/u,
        replacement: `${
          new URL("../../packages/shared-types-validation/src/", import.meta.url).pathname
        }$1.ts`
      },
      {
        find: "@taskedin/cms-page-builder-engine",
        replacement: new URL("../../packages/cms-page-builder-engine/src/index.ts", import.meta.url)
          .pathname
      },
      {
        find: "@taskedin/shared-types-validation",
        replacement: new URL("../../packages/shared-types-validation/src/index.ts", import.meta.url)
          .pathname
      }
    ]
  },
  test: {
    environment: "node"
  }
});
