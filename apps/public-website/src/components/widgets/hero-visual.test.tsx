import type { PublicMedia } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HeroDeviceStage } from "./hero-visual";

function artwork(id: string): PublicMedia {
  return {
    id,
    url: `/uploads/media/${id}.png`,
    mimeType: "image/png",
    height: 400,
    width: 800,
    altTextAr: "",
    altTextEn: "",
    variants: [
      { url: `/uploads/media/${id}.webp`, mimeType: "image/webp", height: 240, width: 480 }
    ]
  };
}

function render(lead: boolean, desktopMediaId = "desktop", mobileMediaId = "mobile") {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
  const media = new Map(["desktop", "mobile"].map((id) => [id, artwork(id)]));
  return renderToStaticMarkup(
    <HeroDeviceStage
      alt="Workspace"
      desktopMediaId={desktopMediaId}
      language="en"
      lead={lead}
      mediaById={media}
      mobileMediaId={mobileMediaId}
    />
  );
}

describe("Device Hero resource selection", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("preloads just the primary responsive candidate for editable library devices", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    const library = ["desktop", "mobile"].map((id, index) => ({
      ...artwork(id),
      url: `/uploads/media/4b60050e-35b3-46c5-bb5b-6d813d48152${index}/${id}.png`,
      imageRevision: 1740000000000 + index,
      variants: []
    }));
    const html = renderToStaticMarkup(
      <HeroDeviceStage
        alt="Workspace"
        desktopMediaId="desktop"
        language="ar"
        lead
        mediaById={new Map(library.map((item) => [item.id, item]))}
        mobileMediaId="mobile"
      />
    );
    const hints = html.match(/<link [^>]*as="image"[^>]*>/gu);
    expect(hints).toHaveLength(1);
    const sources = Array.from(html.matchAll(/<source [^>]*srcSet="([^"]+)"/gu), (m) => m[1]);
    expect(sources).toHaveLength(2);
    expect(sources[0]).toContain("v-1740000000000.png");
    expect(sources[1]).toContain("v-1740000000001.png");
    expect(hints?.[0]).toContain('imageSrcSet="' + sources[0] + '"');
    expect(hints?.[0]).toContain('imageSizes="min(89.489vw, 945px)"');
    for (const { url } of library) expect(html).toContain('src="' + url + '"');
  });

  it("preloads the main picture once with the same candidates and size as its source", () => {
    const html = render(true);
    const hints = html.match(/<link [^>]*as="image"[^>]*>/gu);
    expect(hints).toHaveLength(1);
    expect(hints?.[0]).toContain("/uploads/media/desktop.webp 480w");
    expect(hints?.[0]).not.toContain(".png");
    expect(html.match(/min\(89\.489vw, 945px\)/gu)).toHaveLength(3);
    expect(html).toContain('sizes="min(41.667vw, 440px)"');
    expect(html.match(/loading="eager"/gu)).toHaveLength(2);
    expect(html).not.toContain("home-hero__device--primary");
  });

  it.each(["", "missing"])(
    "centers the desktop picture when the phone is unavailable (%s)",
    (mobileMediaId) => {
      const html = render(true, "desktop", mobileMediaId);
      expect(html).toContain("home-hero__device--browser home-hero__device--primary");
      expect(html).not.toContain("home-hero__device--mobile");
      expect(html.match(/min\(89\.489vw, 945px\)/gu)).toHaveLength(3);
      expect(html.match(/loading="eager"/gu)).toHaveLength(1);
    }
  );

  it("uses the primary phone width if desktop artwork is absent", () => {
    const html = render(true, "");
    expect(html).toMatch(/<link [^>]*mobile\.webp 480w/u);
    expect(html.match(/min\(58vw, 520px\)/gu)).toHaveLength(3);
    expect(html).toContain("home-hero__device--primary");
  });

  it("keeps a later or preview image in the document without adding a preload", () => {
    const html = render(false);
    expect(html).not.toContain('as="image"');
    expect(html).toContain("/uploads/media/desktop.png");
  });
});
