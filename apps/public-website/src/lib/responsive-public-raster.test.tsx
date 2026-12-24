import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CmsMedia } from "../components/ui/cms-media";
import { buildPublicMediaMap, selectPublicMedia } from "./public-media";
import { parsePublicMedia } from "./public-media-validation";
import { responsiveWebpSource } from "./responsive-public-raster";

const root = "/uploads/media/4b60050e-35b3-46c5-bb5b-6d813d481527";
const image = {
  id: "feature",
  url: root + "/card.webp",
  imageRevision: 1740000000000,
  mimeType: "image/webp" as const,
  width: 1536,
  height: 1024,
  variants: [],
  altTextAr: "بطاقة",
  altTextEn: "Card"
};

function render(sizes: string, revision = image.imageRevision) {
  const media = selectPublicMedia(buildPublicMediaMap([{ ...image, imageRevision: revision }]), {
    mediaId: image.id,
    usage: "meaningful",
    language: "ar",
    required: true,
    apiBaseUrl: "/api/v1"
  });
  return renderToStaticMarkup(<CmsMedia media={media} sizes={sizes} />);
}

describe("public library artwork", () => {
  it("renders responsive cards with the original URL, dimensions, alt and lazy loading", () => {
    const html = render("(max-width: 599px) 90vw, 328px");
    expect(html).toContain('type="image/webp"');
    expect(html).toContain("v-1740000000000.webp");
    expect(html).toContain('src="' + image.url + '"');
    expect(html).toContain('alt="بطاقة"');
    expect(html).toContain('width="1536"');
    expect(html).toContain('height="1024"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain("3840w");
  });

  it("keeps icon candidates small and invalidates cached sources on replace", () => {
    const html = render("22px", 1740000000001);
    expect(html).toContain("v-1740000000001.webp");
    expect(html).not.toContain("v-1740000000000.webp");
    expect(html).toContain(" 32w");
    expect(html).toContain(" 48w");
    expect(html).not.toContain(" 640w");
    expect(html).toContain('src="' + image.url + '"');
  });

  it("uses a revision when the library replaces artwork under a checksum key", () => {
    const src = "/uploads/public-design/" + "a".repeat(64) + "/card.webp";
    expect(responsiveWebpSource({ ...image, src }, "26px")?.srcSet).toContain(
      "v-1740000000000.webp"
    );
  });

  it.each([0, -1, 1.25, "100", NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid revision %s",
    (imageRevision) => expect(parsePublicMedia({ ...image, imageRevision })).toBeNull()
  );

  it.each([
    root + ".png",
    image.url + "?v=1",
    image.url + "#name",
    "https://example.org" + image.url,
    root + "/%2e%2e.webp",
    root + "/a/b.webp",
    root + ".svg",
    "/uploads/media/not-an-id.webp"
  ])("does not optimize mismatched or unsafe sources %s", (src) => {
    expect(responsiveWebpSource({ ...image, src }, "22px")).toBeUndefined();
  });
});
