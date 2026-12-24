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

function hints(html: string) {
  return html.match(/<link\b[^>]*\bas="image"[^>]*>/gu) ?? [];
}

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
    const links = hints(html);
    expect(links).toHaveLength(1);
    expect(links[0]).toContain('rel="preload"');
    expect(links[0]).toContain('type="image/webp"');
    expect(links[0]).toContain('fetchPriority="high"');
    expect(links[0]).not.toContain("href=");
    const source = html.match(/<source [^>]*>/u)?.[0];
    expect(links[0]).toContain('imageSrcSet="' + source?.match(/srcSet="([^"]+)"/u)?.[1] + '"');
    expect(links[0]).toContain('imageSizes="' + source?.match(/sizes="([^"]+)"/u)?.[1] + '"');
  });

  it("preloads the current editable cover directly without an optimizer cache", () => {
    const url = "/uploads/media/5d6426b3-b67e-4d43-a99e-ef416055c433.jpg";
    for (const src of [url, url + "?v=2", url + "?v=3"]) {
      const article = { ...image, mimeType: "image/jpeg" as const, src };
      const html = renderToStaticMarkup(<ArticleMedia media={article} cover />);
      expect(hints(html)).toHaveLength(1);
      expect(hints(html)[0]).toContain('href="' + src + '"');
      expect(html).toContain('src="' + src + '"');
      expect(html).not.toContain("/_next/image");
    }
  });

  it("hints only the preferred format and leaves remote sources to the picture", () => {
    const avif = {
      mimeType: "image/avif" as const,
      srcSet: "/uploads/a.avif 400w, /uploads/b.avif 800w"
    };
    const webp = { mimeType: "image/webp" as const, srcSet: "/uploads/a.webp 400w" };
    const render = (cover: ReadyPublicMedia) =>
      renderToStaticMarkup(<ArticleMedia media={cover} cover />);
    const markup = render({ ...image, sources: [avif, webp] });
    expect(hints(markup)).toHaveLength(1);
    expect(hints(markup)[0]).toContain('type="image/avif"');
    expect(hints(markup)[0]).toContain(avif.srcSet);
    expect(hints(markup)[0]).not.toContain(webp.srcSet);
    expect(markup).toContain(webp.srcSet);
    const mixed = { ...avif, srcSet: avif.srcSet + ", https://cdn.example.test/c.avif 1600w" };
    expect(hints(render({ ...image, sources: [mixed, webp] }))).toHaveLength(0);
    expect(hints(render({ ...image, src: "https://cdn.example.test/a.png" }))).toHaveLength(0);
  });

  it.each([
    "/uploads/media/%2e%2e/x.webp 400w",
    "/uploads/first.webp 400w, //cdn.example.test/a.webp 800w",
    "/uploads/malformed.webp nope"
  ])("skips preload when a source set is unsafe or unrecognized (%s)", (srcSet) => {
    const sources = [{ mimeType: "image/webp" as const, srcSet }];
    const html = renderToStaticMarkup(<ArticleMedia media={{ ...image, sources }} cover />);
    expect(hints(html)).toHaveLength(0);
  });

  it("keeps library figures lazy and uses native variants first", () => {
    const src = "/uploads/public-design/" + "b".repeat(64) + ".jpg";
    const figure = { ...image, src, mimeType: "image/jpeg" as const };
    const html = renderToStaticMarkup(<ArticleMedia media={figure} />);
    expect(html).toContain("/_next/image?url=" + encodeURIComponent(src));
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('fetchPriority="high"');
    expect(hints(html)).toHaveLength(0);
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
