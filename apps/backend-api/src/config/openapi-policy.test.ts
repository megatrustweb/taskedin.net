import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shouldExposeOpenApi } from "./openapi-policy.js";

describe("OpenAPI exposure policy", () => {
  it.each(["development", "test"] as const)(
    "allows explicit enablement in %s only",
    (appEnvironment) => {
      expect(shouldExposeOpenApi({ appEnvironment, enabled: true })).toBe(true);
      expect(shouldExposeOpenApi({ appEnvironment, enabled: false })).toBe(false);
    }
  );

  it.each(["staging", "production"] as const)(
    "fails closed in deployed %s even if enablement reaches runtime",
    (appEnvironment) => {
      expect(shouldExposeOpenApi({ appEnvironment, enabled: true })).toBe(false);
    }
  );

  it("guards Swagger document creation in the application bootstrap", () => {
    const source = readFileSync(new URL("../main.ts", import.meta.url), "utf8");
    const registration = source.indexOf("registerOpenApi(app,");
    const listen = source.indexOf("await app.listen");

    expect(registration).toBeGreaterThan(-1);
    expect(listen).toBeGreaterThan(registration);
    expect(source).not.toContain("SwaggerModule");
  });
});
