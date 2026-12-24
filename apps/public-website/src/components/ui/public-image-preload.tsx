import { isPublicMediaVariantMimeType } from "@taskedin/shared-types-validation/public-media-values";
import { isSafePublicInternalUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

import type { ReadyPublicMedia } from "../../lib/public-media";
import type { PublicPage } from "../../lib/types";

export function isLeadingPublicWidget({
  page,
  widget,
  editorPreview,
  privatePreview
}: Readonly<{
  page: Pick<PublicPage, "widgets">;
  widget: { id: string };
  editorPreview?: boolean;
  privatePreview?: boolean;
}>) {
  return (
    !editorPreview &&
    !privatePreview &&
    page.widgets?.find((item) => !item.status || item.status === "ACTIVE")?.id === widget.id
  );
}

// Both CMS variants and the Next optimizer emit width descriptors. Leave
// external, mixed-origin or unrecognized source sets to the browser.
function isLocalCandidate(candidate: string) {
  const url = candidate.trim().match(/^(\S+) [1-9]\d*w$/u)?.[1];
  return Boolean(
    url &&
    (url.startsWith("/uploads/") || url.startsWith("/_next/image?")) &&
    isSafePublicInternalUrl(url)
  );
}

// An imperative preload in a streamed server component can arrive only in
// the Flight payload, after the browser has already parsed the picture.
export function PublicImagePreload({
  media,
  sizes
}: Readonly<{ media: ReadyPublicMedia; sizes: string }>) {
  if (
    !media.src.startsWith("/uploads/") ||
    !isSafePublicInternalUrl(media.src) ||
    !isPublicMediaVariantMimeType(media.mimeType)
  )
    return null;

  // React skips automatic preloads inside picture. One preferred format and
  // matching candidates let the browser reuse the request without fetching
  // the fallback too. Editable originals retain their exact public URL.
  const source = media.sources[0];
  if (source && !source.srcSet.split(",").every(isLocalCandidate)) return null;
  return (
    <link
      rel="preload"
      as="image"
      fetchPriority="high"
      type={source?.mimeType ?? media.mimeType}
      href={source ? undefined : media.src}
      imageSrcSet={source?.srcSet}
      imageSizes={source ? sizes : undefined}
    />
  );
}
