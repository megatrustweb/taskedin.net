import { describe, expect, it } from "vitest";

import {
  isPublicMediaMimeType,
  isPublicMediaVariantMimeType,
  publicMediaMimeTypes,
  publicMediaVariantMimeTypes
} from "./public-media-values.ts";
import {
  publicPresentationAlignments,
  publicPresentationDensities,
  publicPresentationHeadingScales,
  publicPresentationLayouts,
  publicPresentationMediaPositions
} from "./public-widget-presentation-values.ts";
import { publicBackgroundPresets } from "./public-theme-values.ts";
import {
  sanitizePublicCanonicalUrl,
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "./public-url-sanitizers.ts";

describe("browser-safe shared contracts", () => {
  it("keeps public URL sanitization fail-closed without loading a schema runtime", () => {
    expect(sanitizePublicInternalUrl("/pricing?source=hero")).toBe("/pricing?source=hero");
    expect(sanitizePublicCtaInternalUrl("#pricing")).toBe("#pricing");
    expect(sanitizePublicHttpUrl("https://taskedin.net/pricing")).toBe(
      "https://taskedin.net/pricing"
    );
    expect(sanitizePublicCanonicalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizePublicCanonicalUrl("/%252e%252e/admin")).toBeNull();
  });

  it("exposes the exact rendering allowlists with pure membership guards", () => {
    expect(publicMediaMimeTypes).toContain("image/svg+xml");
    expect(publicMediaVariantMimeTypes).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif"
    ]);
    expect(isPublicMediaMimeType("image/webp")).toBe(true);
    expect(isPublicMediaMimeType("text/html")).toBe(false);
    expect(isPublicMediaVariantMimeType("image/avif")).toBe(true);
    expect(isPublicMediaVariantMimeType("image/svg+xml")).toBe(false);
    expect(publicBackgroundPresets).toContain("floatingShapes");
    expect(publicPresentationLayouts).toContain("carousel");
    expect(publicPresentationAlignments).toEqual(["start", "center", "end"]);
    expect(publicPresentationMediaPositions).toContain("background");
    expect(publicPresentationDensities).toContain("comfortable");
    expect(publicPresentationHeadingScales).toContain("compact");
  });
});
