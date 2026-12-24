import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { MediaStorage, PutMediaObjectInput, StoredMediaObject } from "@taskedin/media";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  importPublicDesignMedia,
  resolvePublicDesignSeedPaths,
  selectedPublicDesignRuntimeRoles,
  type PublicDesignManifest
} from "./public-design-media.ts";

const temporaryDirectories: string[] = [];

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function entry(
  file: string,
  bytes: Uint8Array,
  runtimeRole: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    file,
    format: "png",
    byteSize: bytes.byteLength,
    width: 320,
    height: 180,
    checksumSha256: sha256(bytes),
    category: "asset",
    runtimeStatus: "selected-local-seed",
    runtimeRole,
    approvalNote: "Staging placeholder; production approval or replacement is required.",
    altText: {
      en: "Staging design media placeholder.",
      ar: "عنصر نائب لوسائط تصميم بيئة الاختبار."
    },
    ...overrides
  };
}

async function fixture() {
  const designRoot = await mkdtemp(join(tmpdir(), "taskedin-design-media-"));
  temporaryDirectories.push(designRoot);
  await mkdir(join(designRoot, "files"), { recursive: true });
  return designRoot;
}

function manifest(entries: ReturnType<typeof entry>[]): PublicDesignManifest {
  return { schemaVersion: 1, entries };
}

function storage(provider: "LOCAL_PLACEHOLDER" | "S3" = "S3") {
  const put = vi.fn().mockImplementation(
    async (input: PutMediaObjectInput): Promise<StoredMediaObject> => ({
      bucket: provider === "S3" ? "taskedin-staging-media" : null,
      publicUrl:
        provider === "S3"
          ? `https://taskedin-staging-media.fra1.digitaloceanspaces.com/${input.storageKey}`
          : `/uploads/${input.storageKey}`,
      storageKey: input.storageKey,
      storageProvider: provider
    })
  );
  return {
    delete: vi.fn(),
    put,
    read: vi.fn()
  } satisfies MediaStorage;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

describe("resolvePublicDesignSeedPaths", () => {
  it("anchors the runtime manifest beneath the database seed package", () => {
    const repositoryRoot = resolve("test-fixtures/taskedin-cms");

    expect(
      resolvePublicDesignSeedPaths({
        repositoryRoot
      })
    ).toEqual({
      designRoot: join(repositoryRoot, "packages/database/prisma/seed/assets/public-design"),
      manifestPath: join(
        repositoryRoot,
        "packages/database/prisma/seed/assets/public-design/manifest.json"
      )
    });
  });
});

describe("committed public design runtime manifest", () => {
  it("allowlists the approved Batch 1 Home media roles", () => {
    expect(selectedPublicDesignRuntimeRoles).toEqual(
      expect.arrayContaining([
        "home-decision-clarity",
        "home-decision-makers",
        "home-platform-capabilities",
        "home-solution-slide-marketing",
        "home-solution-slide-operations",
        "home-solution-slide-product",
        "home-solution-slide-sales",
        "home-store-download-devices",
        "home-showcase-card-6",
        "home-showcase-card-7",
        "home-showcase-card-8",
        "home-use-cases",
        "home-use-case-card-1",
        "home-use-case-card-2",
        "home-use-case-card-3",
        "home-use-case-card-4",
        "home-use-case-card-5",
        "home-use-case-card-6"
      ])
    );
  });

  it("allowlists the approved Saudi popup illustration", () => {
    expect(selectedPublicDesignRuntimeRoles).toContain("popup-saudi-night-city");
  });

  it("contains every approved role without depending on private documentation", async () => {
    const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const { designRoot, manifestPath } = resolvePublicDesignSeedPaths({ repositoryRoot });
    expect(designRoot.replaceAll("\\", "/")).not.toContain("/docs/");
    expect(designRoot).toBe(
      join(repositoryRoot, "packages/database/prisma/seed/assets/public-design")
    );

    const actual = JSON.parse(await readFile(manifestPath, "utf8")) as PublicDesignManifest;
    const selectedRoles = actual.entries.flatMap((manifestEntry) => [
      manifestEntry.runtimeRole,
      ...(manifestEntry.runtimeAliases ?? [])
    ]);
    const leaders = actual.entries.find(
      (manifestEntry) => manifestEntry.runtimeRole === "home-decision-makers"
    );

    expect([...selectedRoles].sort()).toEqual([...selectedPublicDesignRuntimeRoles].sort());
    expect(new Set(selectedRoles).size).toBe(selectedPublicDesignRuntimeRoles.length);
    expect(leaders).toMatchObject({
      byteSize: 315252,
      checksumSha256: "330e736bbf9c74d7b70c71d146db1a24eb3994e2f2399e8f7afecb241e58a106",
      height: 571,
      width: 691
    });
    expect(
      actual.entries.find((manifestEntry) => manifestEntry.runtimeRole === "home-mobile-showcase")
    ).toMatchObject({
      byteSize: 104070,
      checksumSha256: "ad59f6fde7180766e0e55397fd1ab3c3d0ba2495ac93b7065ec254a19d98c0d0",
      format: "png",
      height: 372,
      width: 185
    });
    expect(
      actual.entries.find(
        (manifestEntry) => manifestEntry.runtimeRole === "home-store-download-devices"
      )
    ).toMatchObject({
      byteSize: 221974,
      checksumSha256: "5b8215bb6bbbc795588b5f246e51b19b0cf16831a02256bbf07d01531d681c36",
      format: "png",
      height: 543,
      width: 1200
    });
    const selectedFiles = actual.entries.flatMap((manifestEntry) => [
      { byteSize: manifestEntry.byteSize, file: manifestEntry.file },
      ...(manifestEntry.variants ?? []).map((variant) => ({
        byteSize: variant.byteSize,
        file: variant.file
      }))
    ]);
    await Promise.all(
      selectedFiles.map(async ({ byteSize, file }) =>
        expect(readFile(join(designRoot, file))).resolves.toHaveLength(byteSize)
      )
    );
  });

  it("provides responsive WebP sources for every Home feature and Use Case card", async () => {
    const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const { manifestPath } = resolvePublicDesignSeedPaths({ repositoryRoot });
    const actual = JSON.parse(await readFile(manifestPath, "utf8")) as PublicDesignManifest;
    const cards = actual.entries.filter((manifestEntry) =>
      /^home-(showcase|use-case-card)-/.test(manifestEntry.runtimeRole ?? "")
    );

    expect(cards).toHaveLength(14);
    for (const card of cards) {
      expect(card.variants?.map((variant) => [variant.format, variant.width])).toEqual([
        ["webp", 400],
        ["webp", 800],
        ["webp", 1200]
      ]);
    }
    const useCaseBanners = cards.filter((card) =>
      /^home-use-case-card-/.test(card.runtimeRole ?? "")
    );
    expect(useCaseBanners).toHaveLength(6);
    for (const banner of useCaseBanners) {
      expect(banner).toMatchObject({
        category: "licensed-stock-photo",
        format: "jpg",
        height: 900,
        width: 1600
      });
      expect(banner.approvalNote).toMatch(/unsplash\.com\/photos\/.+Unsplash License/);
      expect(banner.variants?.map((variant) => [variant.width, variant.height])).toEqual([
        [400, 225],
        [800, 450],
        [1200, 675]
      ]);
    }
    expect(
      cards
        .flatMap((card) => card.variants ?? [])
        .reduce((sum, variant) => sum + variant.byteSize, 0)
    ).toBeLessThan(3_500_000);
  });

  it("provides native responsive WebP sources for critical shared and Home media", async () => {
    const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const { manifestPath } = resolvePublicDesignSeedPaths({ repositoryRoot });
    const actual = JSON.parse(await readFile(manifestPath, "utf8")) as PublicDesignManifest;
    const expectedWidths = new Map<string, number[]>([
      ["brand-header-logo", [160, 320, 483]],
      ["brand-logo-mark", [64, 128, 256]],
      ["home-hero-browser", [480, 720, 945]],
      ["home-hero-mobile", [192, 384, 440]]
    ]);

    for (const [runtimeRole, widths] of expectedWidths) {
      const asset = actual.entries.find((entry) => entry.runtimeRole === runtimeRole);
      expect(asset, runtimeRole).toBeDefined();
      expect(
        asset?.variants?.map((variant) => [variant.format, variant.width]),
        runtimeRole
      ).toEqual(widths.map((width) => ["webp", width]));
      expect(
        asset?.variants?.reduce((sum, variant) => sum + variant.byteSize, 0),
        runtimeRole
      ).toBeLessThan(180_000);
    }
  });

  it("provides bounded responsive WebP sources for the active popup illustration", async () => {
    const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const { manifestPath } = resolvePublicDesignSeedPaths({ repositoryRoot });
    const actual = JSON.parse(await readFile(manifestPath, "utf8")) as PublicDesignManifest;
    const popup = actual.entries.find(
      (manifestEntry) => manifestEntry.runtimeRole === "popup-saudi-night-city"
    );

    expect(
      popup?.variants?.map((variant) => [variant.format, variant.width, variant.height])
    ).toEqual([
      ["webp", 384, 480],
      ["webp", 768, 960]
    ]);
    expect(popup?.variants?.reduce((sum, variant) => sum + variant.byteSize, 0)).toBeLessThan(
      180_000
    );
  });
});

describe("importPublicDesignMedia", () => {
  it("maps approved aliases to one checksum-backed media record", async () => {
    const designRoot = await fixture();
    const bytes = Buffer.from("shared-about-image");
    await writeFile(join(designRoot, "files", "shared.png"), bytes);
    const mediaFile = { upsert: vi.fn().mockResolvedValue({ id: "media_shared" }) };
    const mediaStorage = storage();

    const result = await importPublicDesignMedia({
      designRoot,
      storage: mediaStorage,
      manifest: manifest([
        entry("files/shared.png", bytes, "home-hero-browser", {
          runtimeAliases: ["about-product-dashboard"]
        })
      ]),
      mediaFile
    });

    expect(result).toEqual({
      "about-product-dashboard": "media_shared",
      "home-hero-browser": "media_shared"
    });
    expect(mediaStorage.put).toHaveBeenCalledTimes(1);
    expect(mediaFile.upsert).toHaveBeenCalledTimes(1);
    expect(mediaFile.upsert.mock.calls[0]?.[0].create.metadata.runtimeRoles).toEqual([
      "about-product-dashboard",
      "home-hero-browser"
    ]);
  });

  it.each([
    ["parent traversal", "../outside.png"],
    ["POSIX absolute path", "/outside.png"],
    ["Windows absolute path", "C:/outside.png"],
    ["Windows backslash absolute path", "C:\\outside.png"]
  ])("rejects %s before reading outside the runtime asset root", async (_label, file) => {
    const designRoot = await fixture();
    const bytes = Buffer.from("outside");
    const mediaFile = { upsert: vi.fn() };
    const mediaStorage = storage();

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: mediaStorage,
        manifest: manifest([entry(file, bytes, "brand-primary-logo")]),
        mediaFile
      })
    ).rejects.toThrow(/beneath the design root/i);
    expect(mediaStorage.put).not.toHaveBeenCalled();
    expect(mediaFile.upsert).not.toHaveBeenCalled();
  });

  it("re-hashes bytes and rejects checksum drift before storage or database writes", async () => {
    const designRoot = await fixture();
    const declaredBytes = Buffer.from("declared");
    await writeFile(join(designRoot, "files", "drift.png"), Buffer.from("changed"));
    const mediaFile = { upsert: vi.fn() };
    const mediaStorage = storage();

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: mediaStorage,
        manifest: manifest([entry("files/drift.png", declaredBytes, "brand-primary-logo")]),
        mediaFile
      })
    ).rejects.toThrow(/checksum/i);
    expect(mediaStorage.put).not.toHaveBeenCalled();
    expect(mediaFile.upsert).not.toHaveBeenCalled();
  });

  it("canonicalizes Windows line endings before validating and storing SVG assets", async () => {
    const designRoot = await fixture();
    const canonicalBytes = Buffer.from("<svg>\n  <path />\n</svg>\n");
    const windowsBytes = Buffer.from(canonicalBytes.toString("utf8").replaceAll("\n", "\r\n"));
    await writeFile(join(designRoot, "files", "background.svg"), windowsBytes);
    const mediaFile = { upsert: vi.fn().mockResolvedValue({ id: "media_background" }) };
    const mediaStorage = storage();

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: mediaStorage,
        manifest: manifest([
          entry("files/background.svg", canonicalBytes, "home-hero-background", {
            format: "svg"
          })
        ]),
        mediaFile
      })
    ).resolves.toEqual({ "home-hero-background": "media_background" });

    const storedInput = mediaStorage.put.mock.calls[0]?.[0] as PutMediaObjectInput;
    if (!("bytes" in storedInput) || !storedInput.bytes) {
      throw new Error("Expected the design-media seed to store canonical SVG bytes.");
    }
    expect(Buffer.from(storedInput.bytes)).toEqual(canonicalBytes);
    expect(storedInput.contentType).toBe("image/svg+xml");
  });

  it("rejects unapproved or duplicate runtime roles", async () => {
    const designRoot = await fixture();
    const first = Buffer.from("first-role-bytes");
    const second = Buffer.from("second-role-bytes");
    await writeFile(join(designRoot, "files", "first.png"), first);
    await writeFile(join(designRoot, "files", "second.png"), second);

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: storage(),
        allowedRuntimeRoles: ["approved-role"],
        manifest: manifest([entry("files/first.png", first, "unexpected-role")]),
        mediaFile: { upsert: vi.fn() }
      })
    ).rejects.toThrow(/approved runtime role/i);

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: storage(),
        allowedRuntimeRoles: ["duplicate-role"],
        manifest: manifest([
          entry("files/first.png", first, "duplicate-role"),
          entry("files/second.png", second, "duplicate-role")
        ]),
        mediaFile: { upsert: vi.fn() }
      })
    ).rejects.toThrow(/unique runtime role/i);
  });

  it("deduplicates content and persists provider-returned storage metadata", async () => {
    const designRoot = await fixture();
    const bytes = Buffer.from("same-image-bytes");
    await writeFile(join(designRoot, "files", "one.png"), bytes);
    await writeFile(join(designRoot, "files", "two.png"), bytes);
    const mediaFile = { upsert: vi.fn().mockResolvedValue({ id: "media_same" }) };
    const mediaStorage = storage("S3");

    const result = await importPublicDesignMedia({
      designRoot,
      storage: mediaStorage,
      manifest: manifest([
        entry("files/one.png", bytes, "brand-primary-logo"),
        entry("files/two.png", bytes, "brand-logo-mark")
      ]),
      mediaFile
    });

    const storageKey = `public-design/${sha256(bytes)}.png`;
    expect(result).toEqual({
      "brand-logo-mark": "media_same",
      "brand-primary-logo": "media_same"
    });
    expect(mediaStorage.put).toHaveBeenCalledTimes(1);
    expect(mediaStorage.put).toHaveBeenCalledWith({
      bytes,
      contentType: "image/png",
      storageKey
    });
    expect(mediaFile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { storageKey },
        create: expect.objectContaining({
          bucket: "taskedin-staging-media",
          storageKey,
          storageProvider: "S3"
        }),
        update: expect.objectContaining({
          bucket: "taskedin-staging-media",
          storageKey,
          storageProvider: "S3"
        })
      })
    );
  });

  it("verifies, uploads, and persists responsive variants with provider URLs", async () => {
    const designRoot = await fixture();
    const base = Buffer.from("responsive-base");
    const compact = Buffer.from("responsive-compact");
    const wide = Buffer.from("responsive-wide");
    await writeFile(join(designRoot, "files", "base.png"), base);
    await writeFile(join(designRoot, "files", "compact.webp"), compact);
    await writeFile(join(designRoot, "files", "wide.webp"), wide);
    const mediaFile = { upsert: vi.fn().mockResolvedValue({ id: "media_responsive" }) };
    const mediaStorage = storage("S3");

    await importPublicDesignMedia({
      designRoot,
      storage: mediaStorage,
      allowedRuntimeRoles: ["responsive-role"],
      manifest: manifest([
        entry("files/base.png", base, "responsive-role", {
          variants: [
            {
              file: "files/compact.webp",
              format: "webp",
              byteSize: compact.byteLength,
              checksumSha256: sha256(compact),
              height: 400,
              width: 400
            },
            {
              file: "files/wide.webp",
              format: "webp",
              byteSize: wide.byteLength,
              checksumSha256: sha256(wide),
              height: 800,
              width: 800
            }
          ]
        })
      ]),
      mediaFile
    });

    expect(mediaStorage.put).toHaveBeenCalledTimes(3);
    expect(mediaFile.upsert.mock.calls[0]?.[0].create.metadata.variants).toEqual([
      {
        height: 400,
        mimeType: "image/webp",
        url: `https://taskedin-staging-media.fra1.digitaloceanspaces.com/public-design/${sha256(compact)}.webp`,
        width: 400
      },
      {
        height: 800,
        mimeType: "image/webp",
        url: `https://taskedin-staging-media.fra1.digitaloceanspaces.com/public-design/${sha256(wide)}.webp`,
        width: 800
      }
    ]);
  });

  it("rejects variant formats that are not supported by the public picture contract", async () => {
    const designRoot = await fixture();
    const base = Buffer.from("base-image");
    const vector = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" />');
    await writeFile(join(designRoot, "files", "base.png"), base);
    await writeFile(join(designRoot, "files", "variant.svg"), vector);

    await expect(
      importPublicDesignMedia({
        designRoot,
        storage: storage(),
        allowedRuntimeRoles: ["responsive-role"],
        manifest: manifest([
          entry("files/base.png", base, "responsive-role", {
            variants: [
              {
                file: "files/variant.svg",
                format: "svg",
                byteSize: vector.byteLength,
                checksumSha256: sha256(vector),
                height: 400,
                width: 400
              }
            ]
          })
        ]),
        mediaFile: { upsert: vi.fn() }
      })
    ).rejects.toThrow(/variant format/i);
  });

  it("uses the same deterministic key across repeated imports", async () => {
    const designRoot = await fixture();
    const bytes = Buffer.from("idempotent-image");
    await writeFile(join(designRoot, "files", "stable.png"), bytes);
    const mediaFile = { upsert: vi.fn().mockResolvedValue({ id: "media_stable" }) };
    const mediaStorage = storage("LOCAL_PLACEHOLDER");
    const options = {
      designRoot,
      storage: mediaStorage,
      manifest: manifest([entry("files/stable.png", bytes, "brand-primary-logo")]),
      mediaFile
    };

    await importPublicDesignMedia(options);
    await importPublicDesignMedia(options);

    expect(mediaStorage.put.mock.calls.map(([call]) => call.storageKey)).toEqual([
      `public-design/${sha256(bytes)}.png`,
      `public-design/${sha256(bytes)}.png`
    ]);
    expect(mediaFile.upsert.mock.calls.map(([call]) => call.where.storageKey)).toEqual([
      `public-design/${sha256(bytes)}.png`,
      `public-design/${sha256(bytes)}.png`
    ]);
  });
});
