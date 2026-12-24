import type { PublicPopupCampaign } from "@taskedin/shared-types-validation";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createPopupImageWarmup, popupImagePresentation } from "./popup-media";

const portrait: PublicPopupCampaign["media"] = {
  id: "poster",
  altText: "Campaign poster",
  width: 768,
  height: 960,
  mimeType: "image/webp",
  url: "/original.webp",
  variants: [
    { url: "/large.webp", width: 768, height: 960, mimeType: "image/webp" },
    { url: "/small.webp", width: 384, height: 480, mimeType: "image/webp" },
    { url: "/small.avif", width: 384, height: 480, mimeType: "image/avif" }
  ]
};

function mockPicture(decode?: () => Promise<void>) {
  const children: unknown[] = [];
  vi.stubGlobal("document", {
    createElement: (tag: string) =>
      tag === "picture" ? { append: (node: unknown) => children.push(node) } : {}
  });
  class MockImage {
    decode = decode;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    removeAttribute = vi.fn();
    remove = vi.fn();
  }
  vi.stubGlobal("Image", MockImage);
  return { children, image: () => children.at(-1) as MockImage };
}

describe("popup artwork", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("warms the displayed WebP once per editable media revision", () => {
    const { children } = mockPicture();
    const media = {
      ...portrait,
      url: "/uploads/media/4b60050e-35b3-46c5-bb5b-6d813d481527/poster.webp",
      imageRevision: 17,
      variants: []
    };
    const { sizes, sources } = popupImagePresentation(media);
    const images = createPopupImageWarmup();
    images.warm(media);
    images.warm(media);
    images.warm({ ...media, imageRevision: 18 });
    expect(children).toHaveLength(4);
    expect(children[0]).toEqual({ type: "image/webp", srcset: sources[0]?.srcSet, sizes });
    expect(sources[0]?.srcSet).toContain("v-17.webp");
    expect(children[2]).toMatchObject({ srcset: expect.stringContaining("v-18.webp") });
    images.dispose();
  });

  it("warms one low-priority picture with the same choices and sizes as the dialog", () => {
    const { children } = mockPicture();
    createPopupImageWarmup().warm(portrait);
    const { sizes, sources, fallback } = popupImagePresentation(portrait);
    expect(sizes).toContain("clamp(144px, 24svh, 224px) * 768 / 960");
    expect(sources).toEqual([
      { mimeType: "image/avif", srcSet: "/small.avif 384w" },
      { mimeType: "image/webp", srcSet: "/small.webp 384w, /large.webp 768w" }
    ]);
    expect(children).toEqual([
      ...sources.map(({ mimeType, srcSet }) => ({ type: mimeType, srcset: srcSet, sizes })),
      expect.objectContaining({
        decoding: "async",
        fetchPriority: "low",
        src: portrait.url,
        sizes,
        srcset: fallback.srcSet
      })
    ]);
  });

  it("decodes once without waiting and cancels only pending work on navigation", async () => {
    let cancel!: () => void;
    const decode = vi.fn(
      () =>
        new Promise<void>((_, reject) => {
          cancel = () => reject(new Error("Image request cancelled"));
        })
    );
    const picture = mockPicture(decode);
    const images = createPopupImageWarmup();
    expect(images.warm(portrait)).toBeUndefined();
    images.warm({ ...portrait });
    expect(decode).toHaveBeenCalledOnce();
    const image = picture.image();
    images.dispose();
    images.dispose();
    expect(image.removeAttribute.mock.calls).toEqual([["srcset"], ["src"]]);
    expect(image.remove).toHaveBeenCalledOnce();
    cancel();
    await Promise.resolve();
  });

  it.each(["onload", "onerror"] as const)(
    "releases the picture after %s even if the decoder throws",
    (event) => {
      const decode = vi.fn(() => {
        throw new Error("Decoder unavailable");
      });
      const picture = mockPicture(decode);
      const images = createPopupImageWarmup();
      images.warm(portrait);
      const image = picture.image();
      image[event]?.();
      expect(image.onload).toBeNull();
      expect(image.onerror).toBeNull();
      images.warm(portrait);
      images.dispose();
      expect(decode).toHaveBeenCalledOnce();
      expect(image.remove).not.toHaveBeenCalled();
    }
  );

  it("does not invent a ratio or a raster source for a dimensionless vector", () => {
    const media = popupImagePresentation({
      id: "vector",
      altText: "Promotion",
      mimeType: "image/svg+xml",
      url: "/vector.svg",
      variants: []
    });
    expect(media.sources).toEqual([]);
    expect(media.sizes).toContain("(max-width: 599px) calc(100vw - 152px)");
    expect(media.fallback).toEqual({ src: "/vector.svg" });
  });
});
