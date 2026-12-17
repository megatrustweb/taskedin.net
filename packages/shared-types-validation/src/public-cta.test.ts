import { describe, expect, it } from "vitest";

type Schema = {
  safeParse(input: unknown): { success: boolean; data?: unknown; error?: unknown };
};

const publicContracts = (await import("./index.ts")) as unknown as {
  publicCtaDestinationSchema?: Schema;
  publicCtaDestinationFieldsSchema?: Schema;
  publicCtaRouteSchema?: Schema;
};

function requiredSchema(value: Schema | undefined, name: string): Schema {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as Schema;
}

describe("public CTA destination contracts", () => {
  it.each(["#pricing", "#contact-request", "/features", "/features?tab=all#grid"])(
    "accepts the safe path or anchor %s",
    (link) => {
      const schema = requiredSchema(
        publicContracts.publicCtaDestinationSchema,
        "publicCtaDestinationSchema"
      );

      expect(schema.safeParse({ kind: "path", link }).success).toBe(true);
    }
  );

  it.each(["#", "##bad", "//evil.test", "javascript:alert(1)", "/../admin"])(
    "rejects the unsafe path or anchor %s",
    (link) => {
      const schema = requiredSchema(
        publicContracts.publicCtaDestinationSchema,
        "publicCtaDestinationSchema"
      );

      expect(schema.safeParse({ kind: "path", link }).success).toBe(false);
    }
  );

  it("accepts exactly one flat persisted destination", () => {
    const schema = requiredSchema(
      publicContracts.publicCtaDestinationFieldsSchema,
      "publicCtaDestinationFieldsSchema"
    );

    expect(schema.safeParse({ pageId: "page-features" }).success).toBe(true);
    expect(schema.safeParse({ link: "/features" }).success).toBe(true);
    expect(schema.safeParse({ externalLinkKey: "free_trial" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(
      schema.safeParse({ pageId: "page-features", externalLinkKey: "free_trial" }).success
    ).toBe(false);
  });

  it("accepts only minimal safe published route rows", () => {
    const schema = requiredSchema(publicContracts.publicCtaRouteSchema, "publicCtaRouteSchema");
    const row = {
      id: "page-reports",
      parentId: "page-features",
      slugAr: "التقارير",
      slugEn: "reports"
    };

    expect(schema.safeParse(row).success).toBe(true);
    expect(schema.safeParse({ ...row, status: "PUBLISHED" }).success).toBe(false);
    expect(schema.safeParse({ ...row, slugEn: "../admin" }).success).toBe(false);
    expect(schema.safeParse({ ...row, slugEn: "reports\u0000hidden" }).success).toBe(false);
  });
});
