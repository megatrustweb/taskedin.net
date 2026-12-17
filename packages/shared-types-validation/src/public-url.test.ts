import { describe, expect, it } from "vitest";

type PublicUrlSanitizer = (input: unknown) => string | null;

const publicContracts = (await import("./index.ts")) as unknown as {
  sanitizePublicCanonicalUrl?: PublicUrlSanitizer;
  sanitizePublicCtaInternalUrl?: PublicUrlSanitizer;
  sanitizePublicHttpUrl?: PublicUrlSanitizer;
  sanitizePublicInternalUrl?: PublicUrlSanitizer;
};

function requiredSanitizer(
  value: PublicUrlSanitizer | undefined,
  name: string
): PublicUrlSanitizer {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as PublicUrlSanitizer;
}

const unsafePublicUrls = [
  "javascript:alert(1)",
  "//evil.example/path",
  "/safe\\evil",
  "/../private",
  "/%2e%2e/private",
  "/%252e%252e/private",
  "/%255c%255cevil.example/path",
  "/safe/%2F%2Fevil.example",
  "/safe/%3Fadmin=true",
  "/safe/%23private",
  "/safe/%0aprivate",
  "/safe/\u0000private",
  " /safe",
  "/safe "
] as const;

describe("public URL sanitizers", () => {
  it.each(["#pricing", "#contact-request", "/features", "/features?tab=all#grid"])(
    "keeps the safe CTA path or anchor %j",
    (url) => {
      const sanitize = requiredSanitizer(
        publicContracts.sanitizePublicCtaInternalUrl,
        "sanitizePublicCtaInternalUrl"
      );

      expect(sanitize(url)).toBe(url);
    }
  );

  it.each(["#", "##bad", "#bad anchor", "#bad/anchor", "javascript:alert(1)", "//evil.test"])(
    "rejects the CTA path or anchor bypass %j",
    (url) => {
      const sanitize = requiredSanitizer(
        publicContracts.sanitizePublicCtaInternalUrl,
        "sanitizePublicCtaInternalUrl"
      );

      expect(sanitize(url)).toBeNull();
    }
  );

  it.each(["/", "/features", "/features?tab=pricing#annual", "/ar/features?q=a%20b"])(
    "keeps the canonical safe internal URL %j",
    (url) => {
      const sanitize = requiredSanitizer(
        publicContracts.sanitizePublicInternalUrl,
        "sanitizePublicInternalUrl"
      );

      expect(sanitize(url)).toBe(url);
    }
  );

  it.each(unsafePublicUrls)("rejects the internal URL bypass %j", (url) => {
    const sanitize = requiredSanitizer(
      publicContracts.sanitizePublicInternalUrl,
      "sanitizePublicInternalUrl"
    );

    expect(sanitize(url)).toBeNull();
  });

  it("keeps only absolute HTTP(S) URLs for externally navigable content", () => {
    const sanitize = requiredSanitizer(
      publicContracts.sanitizePublicHttpUrl,
      "sanitizePublicHttpUrl"
    );

    expect(sanitize("https://www.example.test/watch?q=1#intro")).toBe(
      "https://www.example.test/watch?q=1#intro"
    );
    expect(sanitize("http://example.test/path")).toBe("http://example.test/path");
    expect(sanitize("/internal")).toBeNull();
    expect(sanitize("//example.test/path")).toBeNull();
    expect(sanitize("https://example.test/%252e%252e/private")).toBeNull();
    expect(sanitize("https://example.test/safe\\evil")).toBeNull();
    expect(sanitize("javascript:alert(1)")).toBeNull();
    expect(sanitize(null)).toBeNull();
  });

  it("accepts internal or absolute HTTP(S) canonical URLs and fails closed otherwise", () => {
    const sanitize = requiredSanitizer(
      publicContracts.sanitizePublicCanonicalUrl,
      "sanitizePublicCanonicalUrl"
    );

    expect(sanitize("/blog/post?preview=0#summary")).toBe("/blog/post?preview=0#summary");
    expect(sanitize("https://www.example.test/blog/post#summary")).toBe(
      "https://www.example.test/blog/post#summary"
    );
    expect(sanitize("//www.example.test/blog/post")).toBeNull();
    expect(sanitize("data:text/html,unsafe")).toBeNull();
    expect(sanitize(42)).toBeNull();
  });
});
