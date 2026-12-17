import type { PublicMediaVariant, PublicPopupCampaign } from "@taskedin/shared-types-validation";

export const popupMediaSizes =
  "(max-width: 599px) calc(100vw - 24px), (max-width: 839px) min(calc(100vw - 32px), 680px), min(44vw, 563px)";

const responsiveMimeOrder: readonly PublicMediaVariant["mimeType"][] = [
  "image/avif",
  "image/webp",
  "image/jpeg",
  "image/png"
];

export interface PopupImageCandidate {
  sizes?: string;
  src: string;
  srcSet?: string;
}

export interface PopupImageSource {
  mimeType: PublicMediaVariant["mimeType"];
  srcSet: string;
}

export interface PopupImagePresentation {
  fallback: PopupImageCandidate;
  sources: PopupImageSource[];
}

/** Use the same source order and viewport sizes as the dialog. A detached
 * picture lets the browser choose one supported format before fetching. */
export function preloadPopupImage(media: PublicPopupCampaign["media"]) {
  const { sources, fallback } = popupImagePresentation(media);
  const picture = document.createElement("picture");
  for (const source of sources) {
    const choice = document.createElement("source");
    choice.type = source.mimeType;
    choice.sizes = popupMediaSizes;
    choice.srcset = source.srcSet;
    picture.append(choice);
  }
  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = "low";
  picture.append(image);
  if (fallback.sizes) image.sizes = fallback.sizes;
  if (fallback.srcSet) image.srcset = fallback.srcSet;
  image.src = fallback.src;
}

export function popupImagePresentation(
  media: PublicPopupCampaign["media"]
): PopupImagePresentation {
  const variantsByMime = new Map<
    PublicMediaVariant["mimeType"],
    Map<number, { src: string; width: number }>
  >();

  for (const variant of media.variants) {
    const variantsByWidth = variantsByMime.get(variant.mimeType) ?? new Map();
    if (!variantsByWidth.has(variant.width)) {
      variantsByWidth.set(variant.width, { src: variant.url, width: variant.width });
    }
    variantsByMime.set(variant.mimeType, variantsByWidth);
  }

  if (
    media.width !== undefined &&
    responsiveMimeOrder.includes(media.mimeType as PublicMediaVariant["mimeType"])
  ) {
    const mimeType = media.mimeType as PublicMediaVariant["mimeType"];
    const variantsByWidth = variantsByMime.get(mimeType) ?? new Map();
    if (!variantsByWidth.has(media.width)) {
      variantsByWidth.set(media.width, { src: media.url, width: media.width });
    }
    variantsByMime.set(mimeType, variantsByWidth);
  }

  const sources = responsiveMimeOrder.flatMap((mimeType) => {
    const entries = variantsByMime.get(mimeType);
    if (!entries) return [];
    const srcSet = [...entries.values()]
      .sort((left, right) => left.width - right.width || left.src.localeCompare(right.src))
      .map(({ src, width }) => `${src} ${width}w`)
      .join(", ");
    return srcSet ? [{ mimeType, srcSet }] : [];
  });
  const matchingSource = sources.find(({ mimeType }) => mimeType === media.mimeType);

  return {
    fallback: {
      src: media.url,
      ...(matchingSource ? { sizes: popupMediaSizes, srcSet: matchingSource.srcSet } : {})
    },
    sources
  };
}
