import { describe, expect, it } from "vitest";
import { collectPublicMediaIds, projectPublicMedia, toPublicMedia } from "./public-media.js";

function mediaRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "media_hero",
    publicUrl: "/uploads/hero.webp",
    mimeType: "image/webp",
    width: 1200,
    height: 800,
    altTextAr: "واجهة تاسكد إن",
    altTextEn: "Taskedin dashboard",
    metadata: {
      focalPoint: { x: 0.25, y: 0.75 },
      variants: [
        {
          url: "https://cdn.example.test/hero-640.webp",
          mimeType: "image/webp",
          width: 640,
          height: 427
        }
      ],
      privateNote: "must never be public"
    },
    storageProvider: "LOCAL",
    bucket: "private-bucket",
    storageKey: "uploads/private/hero.webp",
    fileName: "hero.webp",
    fileSize: 42,
    category: "IMAGE",
    uploadedById: "staff_1",
    createdById: "staff_1",
    updatedById: "staff_2",
    deletedAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-02T00:00:00.000Z"),
    ...overrides
  };
}

describe("collectPublicMediaIds", () => {
  it("keeps captions plain and ignores text overrides during file discovery", () => {
    expect(toPublicMedia(mediaRow({ captionEn: " Dashboard ", captionAr: "صورة" }))).toMatchObject({
      captionEn: "Dashboard",
      captionAr: "صورة"
    });
    expect(toPublicMedia(mediaRow({ captionEn: "<b>text</b>" }))).not.toHaveProperty("captionEn");
    expect(
      collectPublicMediaIds({
        mediaText: [{ id: "unused", mediaId: "wrong" }],
        mobileMediaId: "phone"
      })
    ).toEqual(["phone"]);
  });
  it("only drops the retired Device Hero background, keeping SEO, sharing and other backgrounds", () => {
    const hero = {
      presentation: { preset: "homeHeroV2" },
      backgroundMediaId: "grid",
      mobileMediaId: "phone"
    };
    const download = { presentation: { preset: "default" }, backgroundMediaId: "file" };
    expect(
      collectPublicMediaIds({
        hero,
        download,
        seoJson: { imageMediaId: "seo" },
        ogJson: { imageMediaId: "sharing" }
      })
    ).toEqual(["phone", "file", "seo", "sharing"]);
  });

  it("ignores retired orb roles but keeps the same asset used by a live field", () => {
    const hero = {
      backgroundMediaId: "grid",
      leftOrbMediaId: "old_left",
      rightOrbMediaId: "old_right",
      desktopMediaId: "desktop",
      mobileMediaId: "phone"
    };
    expect(collectPublicMediaIds([hero, { mediaId: "old_right" }])).toEqual([
      "grid",
      "desktop",
      "phone",
      "old_right"
    ]);
  });

  it("collects only allowlisted media ID property shapes in deterministic first-seen order", () => {
    const value = {
      heroMediaId: "media_hero",
      nested: {
        galleryMediaIds: ["media_two", "media_hero", "", 12, "unsafe/id"],
        arbitraryId: "media_wrong",
        mediaId: "media_generic",
        heroMediaIdentifier: "media_lookalike",
        assetMediaIdsExtra: ["media_lookalike_two"]
      },
      url: "https://example.test/media_url"
    };

    expect(collectPublicMediaIds(value)).toEqual(["media_hero", "media_two", "media_generic"]);
  });

  it("discovers localized and nested About media references", () => {
    const value = {
      widgets: [
        {
          config: {
            mediaId: "media_shared",
            mediaIdAr: "media_ar",
            mediaIdEn: "media_en"
          },
          contentAr: {
            cards_grid: [{ iconMediaId: "media_icon" }],
            logos: [{ mediaId: "media_logo" }]
          },
          contentEn: {
            cards_grid: [{ iconMediaId: "media_icon" }],
            logos: [{ mediaId: "media_logo" }]
          }
        }
      ]
    };

    expect(collectPublicMediaIds(value)).toEqual([
      "media_shared",
      "media_ar",
      "media_en",
      "media_icon",
      "media_logo"
    ]);
  });

  it("adds explicit branding references, deduplicates, and ignores invalid values", () => {
    expect(
      collectPublicMediaIds({ iconMediaId: "media_icon" }, [
        "media_logo",
        "media_icon",
        "unsafe/id",
        "",
        null
      ])
    ).toEqual(["media_logo", "media_icon"]);
  });

  it("caps 5,000 unique IDs while preserving branding precedence, dedupe, and order", () => {
    const contentIds = Array.from(
      { length: 5_000 },
      (_, index) => `media_${index.toString().padStart(4, "0")}`
    );

    const result = collectPublicMediaIds({ galleryMediaIds: contentIds }, [
      "media_brand",
      "media_0000",
      "media_brand"
    ]);

    expect(result).toHaveLength(512);
    expect(result.slice(0, 3)).toEqual(["media_brand", "media_0000", "media_0001"]);
    expect(result.at(-1)).toBe("media_0510");
  });

  it("does not read inherited properties or loop through cyclic objects", () => {
    const value = Object.create({ inheritedMediaId: "media_inherited" }) as Record<string, unknown>;
    value.ownMediaId = "media_own";
    value.self = value;

    expect(collectPublicMediaIds(value)).toEqual(["media_own"]);
  });

  it("stops traversal before hostile nesting can consume unbounded work", () => {
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let index = 0; index < 40; index += 1) {
      const child: Record<string, unknown> = {};
      cursor.child = child;
      cursor = child;
    }
    cursor.deepMediaId = "media_too_deep";
    root.safeMediaId = "media_safe";

    expect(collectPublicMediaIds(root)).toEqual(["media_safe"]);
  });

  it("stops breadth traversal before visiting more than 4,096 object or array nodes", () => {
    const value = {
      branches: Array.from({ length: 5_000 }, () => ({})),
      afterBudget: { imageMediaId: "media_after_budget" }
    };

    expect(collectPublicMediaIds(value)).toEqual([]);
  });

  it("charges every invalid MediaIds candidate against the 4,096-value budget", () => {
    const value = {
      galleryMediaIds: Array.from({ length: 5_000 }, () => "unsafe/id"),
      lateMediaId: "media_after_invalid_candidates"
    };

    expect(collectPublicMediaIds(value)).toEqual([]);
  });

  it("charges duplicate MediaIds candidates before inspecting later properties", () => {
    const value = {
      galleryMediaIds: Array.from({ length: 5_000 }, () => "media_duplicate"),
      lateMediaId: "media_after_duplicate_candidates"
    };

    expect(collectPublicMediaIds(value)).toEqual(["media_duplicate"]);
  });

  it("charges every primitive property in a huge flat object against the budget", () => {
    const value: Record<string, unknown> = Object.fromEntries(
      Array.from({ length: 5_000 }, (_, index) => [`primitive_${index}`, index])
    );
    value.lateMediaId = "media_after_flat_object";

    expect(collectPublicMediaIds(value)).toEqual([]);
  });
});

describe("toPublicMedia", () => {
  it("updates every public size on rename without changing any persisted object URLs", () => {
    const path = "/uploads/public-design/" + "1".repeat(64);
    const size = "/uploads/public-design/" + "2".repeat(64);
    const row = mediaRow({
      fileName: "Team Logo.png",
      publicUrl: path + ".png",
      mimeType: "image/png",
      metadata: {
        variants: [{ url: size + ".webp", width: 320, height: 87, mimeType: "image/webp" }]
      }
    });
    expect(toPublicMedia(row)).toMatchObject({
      url: path + "/team-logo.png",
      variants: [{ url: size + "/team-logo-320w.webp" }]
    });
    const renamed = toPublicMedia({ ...row, fileName: "شعار جديد.jpg" });
    const label = encodeURIComponent("شعار-جديد");
    expect(renamed).toMatchObject({
      id: row.id,
      url: path + "/" + label + ".png",
      variants: [{ url: size + "/" + label + "-320w.webp" }]
    });
    expect(renamed).not.toHaveProperty("fileName");
    expect(row.publicUrl).toBe(path + ".png");
    expect(row.metadata.variants[0]?.url).toBe(size + ".webp");
  });

  it("serves legacy originals and responsive variants through the current host", () => {
    const row = mediaRow({ publicUrl: "http://localhost:4000/uploads/hero.webp" });
    row.metadata.variants[0].url = "http://127.0.0.1:4000/uploads/hero-640.webp";
    expect(toPublicMedia(row)).toMatchObject({
      url: "/uploads/hero.webp",
      variants: [{ url: "/uploads/hero-640.webp" }]
    });
  });

  it("returns only the approved public projection and parsed metadata keys", () => {
    expect(toPublicMedia(mediaRow())).toEqual({
      id: "media_hero",
      url: "/uploads/hero.webp",
      mimeType: "image/webp",
      width: 1200,
      height: 800,
      altTextAr: "واجهة تاسكد إن",
      altTextEn: "Taskedin dashboard",
      focalPoint: { x: 0.25, y: 0.75 },
      variants: [
        {
          url: "https://cdn.example.test/hero-640.webp",
          mimeType: "image/webp",
          width: 640,
          height: 427
        }
      ]
    });
  });

  it("omits invalid metadata parts and never forwards arbitrary metadata", () => {
    expect(
      toPublicMedia(
        mediaRow({
          metadata: {
            focalPoint: { x: 2, y: 0.5, secret: true },
            variants: [
              {
                url: "javascript:alert(1)",
                mimeType: "image/webp",
                width: 640,
                height: 427
              },
              {
                url: "/uploads/valid.png",
                mimeType: "image/png",
                width: 320,
                height: 200
              }
            ],
            storageKey: "leak",
            nested: { token: "leak" }
          }
        })
      )
    ).toEqual({
      id: "media_hero",
      url: "/uploads/hero.webp",
      mimeType: "image/webp",
      width: 1200,
      height: 800,
      altTextAr: "واجهة تاسكد إن",
      altTextEn: "Taskedin dashboard",
      variants: [
        {
          url: "/uploads/valid.png",
          mimeType: "image/png",
          width: 320,
          height: 200
        }
      ]
    });
  });

  it("omits both dimensions when a complete valid pair is unavailable", () => {
    expect(toPublicMedia(mediaRow({ height: null }))).toEqual({
      id: "media_hero",
      url: "/uploads/hero.webp",
      mimeType: "image/webp",
      altTextAr: "واجهة تاسكد إن",
      altTextEn: "Taskedin dashboard",
      focalPoint: { x: 0.25, y: 0.75 },
      variants: [
        {
          url: "https://cdn.example.test/hero-640.webp",
          mimeType: "image/webp",
          width: 640,
          height: 427
        }
      ]
    });
  });

  it.each([
    ["deleted", { deletedAt: new Date("2026-08-02T00:00:00.000Z") }],
    ["private/no public URL", { publicUrl: null }],
    ["unsafe URL", { publicUrl: "javascript:alert(1)" }],
    ["invalid MIME type", { mimeType: "text/html" }],
    ["invalid required ID", { id: "unsafe/id" }]
  ])("omits %s media", (_label, overrides) => {
    expect(toPublicMedia(mediaRow(overrides))).toBeNull();
  });

  it("normalizes missing localized alt text to safe empty strings", () => {
    expect(toPublicMedia(mediaRow({ altTextAr: null, altTextEn: null }))).toMatchObject({
      altTextAr: "",
      altTextEn: ""
    });
  });
});

describe("projectPublicMedia", () => {
  it("projects requested rows in ID order and deduplicates unusable and duplicate records", () => {
    const rows = [
      mediaRow({ id: "media_two", publicUrl: "/uploads/two.webp" }),
      mediaRow(),
      mediaRow({ id: "media_hero", publicUrl: "/uploads/duplicate.webp" }),
      mediaRow({ id: "media_deleted", deletedAt: new Date("2026-08-02T00:00:00.000Z") })
    ];

    expect(projectPublicMedia(["media_hero", "media_two", "media_deleted"], rows)).toEqual([
      expect.objectContaining({ id: "media_hero", url: "/uploads/hero.webp" }),
      expect.objectContaining({ id: "media_two", url: "/uploads/two.webp" })
    ]);
  });
});
