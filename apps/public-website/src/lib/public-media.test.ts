import type { PublicMedia } from "@taskedin/shared-types-validation";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildPublicMediaMap,
  resolvePublicMediaUrl,
  selectPublicMedia,
  type SelectedPublicMedia
} from "./public-media";

const apiBaseUrl = "https://cms.taskedin.test/api/v1";

function image(overrides: Partial<PublicMedia> = {}): PublicMedia {
  return {
    altTextAr: "لوحة متابعة الفريق",
    altTextEn: "Team dashboard",
    focalPoint: { x: 0.25, y: 0.75 },
    height: 900,
    id: "dashboard",
    mimeType: "image/png",
    url: "/uploads/dashboard.png",
    variants: [],
    width: 1600,
    ...overrides
  };
}

function expectReady(
  media: SelectedPublicMedia | null
): asserts media is Extract<SelectedPublicMedia, { status: "ready" }> {
  expect(media?.status).toBe("ready");
  if (!media || media.status !== "ready") throw new Error("Expected ready media");
}

describe("buildPublicMediaMap", () => {
  it("keeps the first valid asset for a duplicate ID and ignores malformed entries", () => {
    const first = image();
    const duplicate = image({ url: "https://cdn.taskedin.test/replacement.png" });
    const malformed = image({ id: "malformed", url: "javascript:alert(1)" }) as PublicMedia;

    const mediaById = buildPublicMediaMap([first, duplicate, malformed]);

    expect([...mediaById.keys()]).toEqual(["dashboard"]);
    expect(mediaById.get("dashboard")).toEqual(first);
  });
});

describe("resolvePublicMediaUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("keeps root-relative media public during server rendering", () => {
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");

    expect(resolvePublicMediaUrl("/uploads/dashboard.png")).toBe("/uploads/dashboard.png");
  });

  it("resolves root-relative media from the API origin rather than below /api/v1", () => {
    expect(resolvePublicMediaUrl("/uploads/dashboard.png", apiBaseUrl)).toBe(
      "https://cms.taskedin.test/uploads/dashboard.png"
    );
  });

  it("preserves approved absolute HTTP(S) media URLs", () => {
    expect(
      resolvePublicMediaUrl("https://cdn.taskedin.test/media/dashboard.avif", apiBaseUrl)
    ).toBe("https://cdn.taskedin.test/media/dashboard.avif");
  });

  it("fails closed for malformed media URLs and unsupported API origins", () => {
    expect(resolvePublicMediaUrl("javascript:alert(1)", apiBaseUrl)).toBeNull();
    expect(resolvePublicMediaUrl("/uploads/%e0%a4%a.png", apiBaseUrl)).toBeNull();
    expect(resolvePublicMediaUrl("/uploads/dashboard.png", "file:///srv/api/v1")).toBeNull();
  });

  it("rejects literal and repeatedly encoded design-handoff paths before origin resolution", () => {
    const forbiddenPaths = [
      "/docs/design/ui-ux/public-website/assets/placeholder.png",
      "/DoCs/DeSiGn/placeholder.png",
      "/%64ocs/design/placeholder.png",
      "/docs%2Fdesign/placeholder.png",
      "/%2564ocs/design/placeholder.png",
      "/docs%252Fdesign/placeholder.png",
      "/%2564ocs%252fdesign/placeholder.png"
    ];

    for (const path of forbiddenPaths) {
      expect(resolvePublicMediaUrl(path, apiBaseUrl), path).toBeNull();
    }
  });

  it("fails closed when a path still changes after the bounded decoding budget", () => {
    const excessivelyEncodedDocs = `/%${"25".repeat(17)}64ocs/design/placeholder.png`;

    expect(resolvePublicMediaUrl(excessivelyEncodedDocs, apiBaseUrl)).toBeNull();
  });

  it("preserves legitimate non-documentation paths with query and fragment data", () => {
    expect(resolvePublicMediaUrl("/uploads/%2564ashboard.png?version=1#preview", apiBaseUrl)).toBe(
      "https://cms.taskedin.test/uploads/%2564ashboard.png?version=1#preview"
    );
    expect(
      resolvePublicMediaUrl(
        "https://cdn.taskedin.test/docs/designer/asset.png?source=/docs/design#preview",
        apiBaseUrl
      )
    ).toBe("https://cdn.taskedin.test/docs/designer/asset.png?source=/docs/design#preview");
  });
});

describe("selectPublicMedia", () => {
  it("retains the accessible label without the local seed note in either locale", () => {
    const media = buildPublicMediaMap([
      image({
        altTextAr: "لوحة الفريق — عنصر نائب للتطوير المحلي.",
        altTextEn: "Team dashboard — local development placeholder."
      })
    ]);
    for (const language of ["ar", "en"] as const) {
      const result = selectPublicMedia(media, {
        apiBaseUrl,
        language,
        mediaId: "dashboard",
        required: true,
        usage: "meaningful"
      });
      expectReady(result);
      expect(result.alt).toBe(language === "ar" ? "لوحة الفريق" : "Team dashboard");
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("keeps default image and responsive variant paths public during SSR", () => {
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    const selected = selectPublicMedia(
      buildPublicMediaMap([
        image({
          variants: [
            {
              height: 360,
              mimeType: "image/webp",
              url: "/uploads/dashboard-640.webp",
              width: 640
            }
          ]
        })
      ]),
      {
        language: "en",
        mediaId: "dashboard",
        required: true,
        usage: "meaningful"
      }
    );

    expectReady(selected);
    expect(selected.src).toBe("/uploads/dashboard.png");
    expect(selected.sources).toEqual([
      {
        mimeType: "image/webp",
        srcSet: "/uploads/dashboard-640.webp 640w"
      }
    ]);
    expect(JSON.stringify(selected)).not.toContain("http://api:4000");
  });

  it("selects requested-language alt text without changing the asset and retains focal point", () => {
    const mediaById = buildPublicMediaMap([image()]);

    const english = selectPublicMedia(mediaById, {
      apiBaseUrl,
      language: "en",
      mediaId: "dashboard",
      required: true,
      usage: "meaningful"
    });
    const arabic = selectPublicMedia(mediaById, {
      apiBaseUrl,
      language: "ar",
      mediaId: "dashboard",
      required: true,
      usage: "meaningful"
    });

    expectReady(english);
    expectReady(arabic);

    expect(english).toMatchObject({
      alt: "Team dashboard",
      aspectRatio: "1600 / 900",
      decorative: false,
      focalPoint: { x: 0.25, y: 0.75 },
      height: 900,
      id: "dashboard",
      src: "https://cms.taskedin.test/uploads/dashboard.png",
      status: "ready",
      width: 1600
    });
    expect(arabic).toMatchObject({
      alt: "لوحة متابعة الفريق",
      id: "dashboard",
      src: english.src,
      status: "ready"
    });
  });

  it("uses the other locale, caller fallback, then a localized generic label for meaningful alt", () => {
    const otherLocale = buildPublicMediaMap([
      image({ altTextAr: "", altTextEn: "English fallback" })
    ]);
    const callerFallback = buildPublicMediaMap([image({ altTextAr: "", altTextEn: "" })]);

    const otherLocaleSelection = selectPublicMedia(otherLocale, {
      apiBaseUrl,
      language: "ar",
      mediaId: "dashboard",
      required: true,
      usage: "meaningful"
    });
    const callerFallbackSelection = selectPublicMedia(callerFallback, {
      apiBaseUrl,
      fallbackAlt: "Dashboard preview",
      language: "en",
      mediaId: "dashboard",
      required: true,
      usage: "meaningful"
    });
    const genericSelection = selectPublicMedia(callerFallback, {
      apiBaseUrl,
      language: "ar",
      mediaId: "dashboard",
      required: true,
      usage: "meaningful"
    });
    expectReady(otherLocaleSelection);
    expectReady(callerFallbackSelection);
    expectReady(genericSelection);

    expect(otherLocaleSelection.alt).toBe("English fallback");
    expect(callerFallbackSelection.alt).toBe("Dashboard preview");
    expect(genericSelection.alt).toBe("وسائط Taskedin");
  });

  it("returns an explicitly decorative model with empty alt text", () => {
    const selected = selectPublicMedia(buildPublicMediaMap([image()]), {
      apiBaseUrl,
      language: "en",
      mediaId: "dashboard",
      required: false,
      usage: "decorative"
    });

    expect(selected).toMatchObject({ alt: "", decorative: true, status: "ready" });
  });

  it("keeps ready decorative media decorative even when required is also set", () => {
    const selected = selectPublicMedia(buildPublicMediaMap([image()]), {
      apiBaseUrl,
      language: "en",
      mediaId: "dashboard",
      required: true,
      usage: "decorative"
    });

    expect(selected).toMatchObject({ alt: "", decorative: true, status: "ready" });
  });

  it("returns an accessible stable-ratio state when required media is missing", () => {
    expect(
      selectPublicMedia(buildPublicMediaMap([]), {
        apiBaseUrl,
        fallbackSize: { height: 9, width: 16 },
        language: "ar",
        mediaId: "missing",
        missingLabel: "الصورة غير متاحة",
        required: true,
        usage: "meaningful"
      })
    ).toEqual({
      aspectRatio: "16 / 9",
      label: "الصورة غير متاحة",
      status: "missing"
    });
  });

  it("returns null when optional decorative media is missing", () => {
    expect(
      selectPublicMedia(buildPublicMediaMap([]), {
        apiBaseUrl,
        language: "en",
        mediaId: "missing-decoration",
        required: false,
        usage: "decorative"
      })
    ).toBeNull();
  });

  it("returns null for missing decorative media even when required is also set", () => {
    expect(
      selectPublicMedia(buildPublicMediaMap([]), {
        apiBaseUrl,
        language: "en",
        mediaId: "missing-decoration",
        required: true,
        usage: "decorative"
      })
    ).toBeNull();
  });

  it("turns repeatedly encoded design-handoff media into a required missing state", () => {
    const selected = selectPublicMedia(
      buildPublicMediaMap([
        image({
          id: "encoded-doc",
          url: "/%2564ocs%252Fdesign/ui-ux/public-website/placeholder.png"
        })
      ]),
      {
        apiBaseUrl,
        language: "en",
        mediaId: "encoded-doc",
        missingLabel: "Image unavailable",
        required: true,
        usage: "meaningful"
      }
    );

    expect(selected).toEqual({
      aspectRatio: "1200 / 900",
      label: "Image unavailable",
      status: "missing"
    });
  });

  it("emits sorted and deduplicated approved responsive image sources only", () => {
    const selected = selectPublicMedia(
      buildPublicMediaMap([
        image({
          variants: [
            {
              height: 720,
              mimeType: "image/webp",
              url: "/uploads/dashboard-1280.webp",
              width: 1280
            },
            {
              height: 360,
              mimeType: "image/avif",
              url: "/uploads/dashboard-640.avif",
              width: 640
            },
            {
              height: 360,
              mimeType: "image/webp",
              url: "/uploads/dashboard-640.webp",
              width: 640
            },
            {
              height: 360,
              mimeType: "image/webp",
              url: "/uploads/ignored-duplicate-width.webp",
              width: 640
            },
            {
              height: 720,
              mimeType: "image/avif",
              url: "https://cdn.taskedin.test/dashboard-1280.avif",
              width: 1280
            }
          ]
        })
      ]),
      {
        apiBaseUrl,
        language: "en",
        mediaId: "dashboard",
        required: true,
        usage: "meaningful"
      }
    );

    expectReady(selected);
    expect(selected.sources).toEqual([
      {
        mimeType: "image/avif",
        srcSet:
          "https://cms.taskedin.test/uploads/dashboard-640.avif 640w, https://cdn.taskedin.test/dashboard-1280.avif 1280w"
      },
      {
        mimeType: "image/webp",
        srcSet:
          "https://cms.taskedin.test/uploads/dashboard-640.webp 640w, https://cms.taskedin.test/uploads/dashboard-1280.webp 1280w"
      }
    ]);
  });
});
