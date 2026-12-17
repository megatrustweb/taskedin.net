import { getImageProps } from "next/image";

import type { ReadyPublicMedia } from "../../../lib/public-media";
import { CmsMedia } from "../../ui/cms-media";

// Only content-addressed originals are immutable. Staff can edit library files in place.
const localRaster = /^\/uploads\/public-design\/[a-f0-9]{64}\.(?:png|jpe?g)$/u;
const compact = "(max-width: 599px) calc(100vw - 32px), (max-width: 839px) calc(100vw - 48px)";
const coverSizes = compact + ", (min-width: 1600px) 744px, 47vw";
const figureSizes = compact + ", (min-width: 1600px) 1020px, 70vw";

function responsiveMedia(media: ReadyPublicMedia, sizes: string): ReadyPublicMedia {
  if (
    media.sources.length ||
    (media.mimeType !== "image/png" && media.mimeType !== "image/jpeg") ||
    !localRaster.test(media.src)
  )
    return media;

  // Use Next's configured widths and loader. Keep the original as the picture fallback.
  const { srcSet } = getImageProps({
    src: media.src,
    width: media.width,
    height: media.height,
    alt: media.alt,
    sizes
  }).props;
  return srcSet ? { ...media, sources: [{ mimeType: "image/webp", srcSet }] } : media;
}

export function ArticleMedia({
  media,
  cover = false
}: Readonly<{ media: ReadyPublicMedia; cover?: boolean }>) {
  const sizes = cover ? coverSizes : figureSizes;
  return <CmsMedia media={responsiveMedia(media, sizes)} sizes={sizes} priority={cover} />;
}
