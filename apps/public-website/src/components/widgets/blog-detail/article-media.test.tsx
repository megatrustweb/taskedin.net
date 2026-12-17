import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ReadyPublicMedia } from "../../../lib/public-media";
import { ArticleMedia } from "./article-media";

const image: ReadyPublicMedia = {
  id: "article",
  src: "/uploads/public-design/" + "e".repeat(64) + ".png",
  mimeType: "image/png",
  status: "ready",
  alt: "التعاون",
  aspectRatio: "1248 / 832",
  width: 1248,
  height: 832,
  focalPoint: { x: 0.25, y: 0.6 },
  decorative: false,
  sources: []
};

describe("article image delivery", () => {
  it("offers responsive WebP candidates in HTML with the original cover as fallback", () => {
    const html = renderToStaticMarkup(<ArticleMedia media={image} cover />);
    expect(html).toContain('type="image/webp"');
    expect(html).toContain("/_next/image?url=" + encodeURIComponent(image.src));
    expect(html).toMatch(/ 640w, .* 750w/);
    expect(html).toContain('src="' + image.src + '"');
    expect(html).toContain('alt="التعاون"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
    expect(html).toContain("object-position:25% 60%");
    expect(html).not.toContain('rel="preload"');
  });

  it("keeps library figures lazy and uses native variants first", () => {
    const src = "/uploads/public-design/" + "b".repeat(64) + ".jpg";
    const figure = { ...image, src, mimeType: "image/jpeg" as const };
    const html = renderToStaticMarkup(<ArticleMedia media={figure} />);
    expect(html).toContain("/_next/image?url=" + encodeURIComponent(src));
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('fetchPriority="high"');
    const sources = [{ mimeType: "image/avif" as const, srcSet: "/uploads/small.avif 640w" }];
    const managed = renderToStaticMarkup(<ArticleMedia media={{ ...figure, sources }} />);
    expect(managed).toContain(sources[0]!.srcSet);
    expect(managed).not.toContain("/_next/image");
  });

  it.each([
    "/uploads/media/5d6426b3-b67e-4d43-a99e-ef416055c433.jpg",
    "/uploads/public-design/replaceable.png",
    "/uploads/public-design/" + "f".repeat(64) + ".png?v=2",
    "https://cdn.example.test/uploads/public-design/file.png",
    "/uploads/media/other.png?version=1",
    "/uploads/media/%2e%2e/file.png",
    "/uploads/media/icon.svg",
    "/uploads/media/clip.gif",
    "/uploads/other/file.png"
  ])("leaves ineligible media unchanged (%s)", (src) => {
    const html = renderToStaticMarkup(<ArticleMedia media={{ ...image, src }} cover />);
    expect(html).not.toContain("/_next/image");
    expect(html).toContain('src="' + src + '"');
  });
});
