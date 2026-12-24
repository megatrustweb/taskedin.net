import { describe, expect, it } from "vitest";

type MediaSchema = {
  safeParse(input: unknown): { success: boolean; data?: unknown; error?: unknown };
};
type MediaResolution = {
  data: Record<string, unknown> | null;
  issues: Array<{ path: PropertyKey[]; message: string }>;
};

const publicContracts = (await import("./index.ts")) as unknown as {
  publicMediaSchema?: MediaSchema;
  resolvePublicMedia?: (input: unknown) => MediaResolution;
};

function requiredExport<T>(value: T | undefined, name: string): T {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as T;
}

function validMedia() {
  return {
    id: "media-home-hero",
    url: "https://cdn.example.test/home-hero.webp",
    mimeType: "image/webp",
    width: 1600,
    height: 900,
    altTextAr: "لقطة للمنتج",
    altTextEn: "Product preview",
    focalPoint: { x: 0.5, y: 0.4 },
    variants: [
      {
        url: "https://cdn.example.test/home-hero-640.avif",
        mimeType: "image/avif",
        width: 640,
        height: 360
      }
    ]
  };
}

const safeCanonicalMediaUrls = [
  "https://cdn.example.test/design/home.webp",
  "http://cdn.example.test/design/home.webp?version=1#preview",
  "/uploads/design/home.webp",
  "/uploads/design/home.webp?next=../query-only#section",
  "/uploads/design/My%20Home.webp",
  "/uploads/design/%E2%9C%93.webp",
  "/uploads/design%2Fhome.webp"
] as const;

const unsafeCanonicalMediaUrls = [
  "/uploads/%3f/../../secret.webp",
  "/uploads/%23/%2e%2e/%2e%2e/secret.webp",
  "/uploads/%253f/%252e%252e/%252e%252e/secret.webp",
  "/uploads/%3F/%2E%2e/%2e%2E/secret.webp",
  "/uploads/%25253f/%25252e%25252e/%25252e%25252e/secret.webp",
  "/uploads/%2e%2e%2fsecret.webp",
  "/uploads/%252e%252e%252fsecret.webp",
  "/%2f%2fcdn.example.test/secret.webp",
  "/uploads/%255csecret.webp",
  " https://cdn.example.test/design/home.webp",
  "https://cdn.example.test/design/home.webp ",
  " /uploads/design/home.webp",
  "/uploads/design/home.webp "
] as const;

describe("publicMediaSchema", () => {
  it("accepts an optional positive safe integer as the image revision", () => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");
    const media = {
      ...validMedia(),
      url: "/uploads/media/11111111-1111-4111-8111-111111111111.webp",
      variants: []
    };
    expect(schema.safeParse(media).success).toBe(true);
    for (const imageRevision of [1, Number.MAX_SAFE_INTEGER]) {
      expect(schema.safeParse({ ...media, imageRevision }).success).toBe(true);
    }
    for (const imageRevision of [null, "1", 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(schema.safeParse({ ...media, imageRevision }).success).toBe(false);
    }
    expect(schema.safeParse({ ...media, updatedAt: new Date(0) }).success).toBe(false);
  });

  it.each(safeCanonicalMediaUrls)("accepts the canonical public media URL %j", (url) => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");
    const media = validMedia();

    expect(schema.safeParse({ ...media, url }).success).toBe(true);
    expect(
      schema.safeParse({
        ...media,
        variants: [{ ...media.variants[0], url }]
      }).success
    ).toBe(true);
  });

  it.each(unsafeCanonicalMediaUrls)(
    "rejects the adversarial primary and responsive-variant URL %j without throwing",
    (url) => {
      const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");
      const resolve = requiredExport(publicContracts.resolvePublicMedia, "resolvePublicMedia");
      const media = validMedia();
      const primaryInput = { ...media, url };
      const variantInput = {
        ...media,
        variants: [{ ...media.variants[0], url }]
      };

      expect(schema.safeParse(primaryInput).success).toBe(false);
      expect(schema.safeParse(variantInput).success).toBe(false);
      expect(() => resolve(primaryInput)).not.toThrow();
      expect(() => resolve(variantInput)).not.toThrow();
      expect(resolve(primaryInput)).toMatchObject({ data: null, issues: expect.any(Array) });
      expect(resolve(variantInput)).toMatchObject({ data: null, issues: expect.any(Array) });
      expect(resolve(primaryInput).issues.length).toBeGreaterThan(0);
      expect(resolve(variantInput).issues.length).toBeGreaterThan(0);
    }
  );

  it("accepts absolute HTTP(S) media URLs and safe root-relative local upload paths", () => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");

    expect(schema.safeParse(validMedia()).success).toBe(true);
    expect(
      schema.safeParse({
        ...validMedia(),
        url: "/uploads/design/home.webp",
        variants: [
          {
            ...validMedia().variants[0],
            url: "/uploads/design/home-640.avif"
          }
        ]
      }).success
    ).toBe(true);
  });

  it.each([
    "//cdn.example.test/home.webp",
    "/uploads/../secret.webp",
    "/uploads/%2e%2e/secret.webp",
    "/uploads/%252e%252e/secret.webp",
    "/uploads\\design\\home.webp",
    "/uploads/%5csecret.webp",
    "uploads/design/home.webp",
    "javascript:alert(1)",
    "file:///private/secret.webp",
    "data:image/webp;base64,AAAA",
    "/uploads/design/\u0000home.webp",
    "https://%"
  ])("rejects the unsafe or malformed public media URL %j", (url) => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");

    expect(schema.safeParse({ ...validMedia(), url }).success).toBe(false);
  });

  it("accepts only the public media read model and approved responsive variants", () => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");

    expect(schema.safeParse(validMedia()).success).toBe(true);
    expect(schema.safeParse({ ...validMedia(), storageKey: "private/object-key" }).success).toBe(
      false
    );
    expect(schema.safeParse({ ...validMedia(), metadata: { source: "admin" } }).success).toBe(
      false
    );
  });

  it.each([
    ["image/gif", 640],
    ["image/webp", 63],
    ["image/avif", 3841]
  ])("rejects variant MIME %s at width %s", (mimeType, width) => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");
    const media = validMedia();
    media.variants[0] = {
      ...media.variants[0],
      mimeType,
      width
    };

    expect(schema.safeParse(media).success).toBe(false);
  });

  it("requires intrinsic width and height together while allowing both to be absent", () => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");
    const withoutDimensions = { ...validMedia(), width: undefined, height: undefined };

    expect(schema.safeParse(validMedia()).success).toBe(true);
    expect(schema.safeParse(withoutDimensions).success).toBe(true);
    expect(schema.safeParse({ ...withoutDimensions, width: 1600 }).success).toBe(false);
    expect(schema.safeParse({ ...withoutDimensions, height: 900 }).success).toBe(false);
  });

  it("rejects invalid media dimensions, unsafe URL protocols, and raw alt markup", () => {
    const schema = requiredExport(publicContracts.publicMediaSchema, "publicMediaSchema");

    expect(schema.safeParse({ ...validMedia(), width: 0 }).success).toBe(false);
    expect(schema.safeParse({ ...validMedia(), url: "javascript:alert(1)" }).success).toBe(false);
    expect(schema.safeParse({ ...validMedia(), altTextEn: "<img src=x>" }).success).toBe(false);
  });
});

describe("resolvePublicMedia", () => {
  it("never throws for malformed persisted URLs and returns null with issues", () => {
    const resolve = requiredExport(publicContracts.resolvePublicMedia, "resolvePublicMedia");

    expect(() => resolve({ ...validMedia(), url: "https://%" })).not.toThrow();
    const result = resolve({ ...validMedia(), url: "https://%" });

    expect(result.data).toBeNull();
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it("normalizes invalid persisted media to absence with validation issues", () => {
    const resolve = requiredExport(publicContracts.resolvePublicMedia, "resolvePublicMedia");

    const result = resolve({ id: "broken", url: "file:///secret", width: -1 });

    expect(result.data).toBeNull();
    expect(result.issues.length).toBeGreaterThan(0);
  });
});
