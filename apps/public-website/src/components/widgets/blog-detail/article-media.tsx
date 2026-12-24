import { PublicImagePreload } from "../../ui/public-image-preload";
import type { ReadyPublicMedia } from "../../../lib/public-media";
import { responsivePublicRaster } from "../../../lib/responsive-public-raster";
import { CmsMedia } from "../../ui/cms-media";

// blog-layout.css adds a 2vw reading gutter on either side of the section.
const compact = "(max-width: 599px) calc(96vw - 32px), (max-width: 839px) calc(96vw - 48px)";
const coverSizes = compact + ", (min-width: 1600px) 744px, 47vw";
const figureSizes = compact + ", (min-width: 1600px) 1020px, 70vw";

function rowSizes(columns: number) {
  if (columns <= 1) return figureSizes;
  const pair = "(max-width: 519px) 96vw, (max-width: 839px) 46vw, 34vw";
  if (columns === 2) return "(min-width: 1600px) 510px, " + pair;
  const large =
    "(min-width: 1600px) " +
    Math.ceil(1020 / columns) +
    "px, (min-width: 1200px) " +
    Math.ceil(70 / columns) +
    "vw, ";
  return large + (columns === 3 ? "(max-width: 639px) 96vw, (max-width: 839px) 32vw, 34vw" : pair);
}

export function ArticleMedia({
  media,
  columns = 1,
  cover = false,
  priority = cover
}: Readonly<{ media: ReadyPublicMedia; columns?: number; cover?: boolean; priority?: boolean }>) {
  const sizes = cover ? coverSizes : rowSizes(columns);
  const image = responsivePublicRaster(media, sizes);
  return (
    <>
      {cover && priority && <PublicImagePreload media={image} sizes={sizes} />}
      <CmsMedia media={image} sizes={sizes} priority={priority} />
    </>
  );
}
