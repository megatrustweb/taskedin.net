import type { PublicMediaVariant, PublicPopupCampaign } from "@taskedin/shared-types-validation";
import { responsiveWebpSource } from "../../lib/responsive-public-raster";

function popupMediaLayout({ width, height }: PublicPopupCampaign["media"]) {
  // The phone dialog has 12px gutters and 64px side rails. Wide banners
  // sit below the close button so they can use the full 16px inset layout.
  const wide = Boolean(width && height && width * 3 >= height * 4);
  const available = wide ? "calc(100vw - 56px)" : "calc(100vw - 152px)";
  const phoneWidth =
    width && height ? `calc(clamp(144px, 24svh, 224px) * ${width} / ${height})` : undefined;
  const phone = phoneWidth ? `min(${available}, ${phoneWidth})` : available;
  return {
    wide,
    phoneWidth,
    sizes: `(max-width: 599px) ${phone}, (max-width: 839px) min(calc(100vw - 32px), 680px), min(44vw, 563px)`
  };
}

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

export interface PopupImagePresentation extends ReturnType<typeof popupMediaLayout> {
  fallback: PopupImageCandidate;
  sources: PopupImageSource[];
}

/** Use the same source order and viewport sizes as the dialog. A detached
 * picture lets the browser choose one supported format before fetching. */
function preloadPopupImage(media: PublicPopupCampaign["media"]) {
  const { sources, fallback, sizes } = popupImagePresentation(media);
  const picture = document.createElement("picture");
  for (const source of sources) {
    const choice = document.createElement("source");
    choice.type = source.mimeType;
    choice.sizes = sizes;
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
  return image;
}

async function decodeArtwork(image: HTMLImageElement) {
  try {
    await image.decode?.();
  } catch {
    // Navigation can cancel the request. The visible picture owns any fallback.
  }
}

export function createPopupImageWarmup() {
  // Keep the URL across chunk retries but release the detached picture after loading.
  const warmed = new Map<string, HTMLImageElement | null>();
  return {
    warm(media: PublicPopupCampaign["media"]) {
      const key = JSON.stringify([media.url, media.imageRevision]);
      if (warmed.has(key)) return;
      const image = preloadPopupImage(media);
      warmed.set(key, image);
      image.onload = image.onerror = () => {
        image.onload = image.onerror = null;
        warmed.set(key, null);
      };
      // Use the existing warm-up window without blocking the configured trigger.
      void decodeArtwork(image);
    },
    dispose() {
      for (const image of warmed.values()) {
        if (!image) continue;
        image.onload = image.onerror = null;
        // Clear both fallbacks before detaching from the responsive sources.
        image.removeAttribute("srcset");
        image.removeAttribute("src");
        image.remove();
      }
      warmed.clear();
    }
  };
}

export function popupImagePresentation(
  media: PublicPopupCampaign["media"]
): PopupImagePresentation {
  const layout = popupMediaLayout(media);
  if (!media.variants.length) {
    const source = responsiveWebpSource({ ...media, src: media.url }, layout.sizes);
    if (source) return { ...layout, sources: [source], fallback: { src: media.url } };
  }
  const variantsByMime = new Map<PublicMediaVariant["mimeType"], Map<number, string>>();
  // At equal width keep the optimized variant ahead of the original.
  for (const { width, mimeType, url } of [...media.variants, media]) {
    if (!width || mimeType === "image/svg+xml") continue;
    const variantsByWidth = variantsByMime.get(mimeType) ?? new Map<number, string>();
    if (!variantsByWidth.has(width)) variantsByWidth.set(width, url);
    variantsByMime.set(mimeType, variantsByWidth);
  }

  const sources = responsiveMimeOrder.flatMap((mimeType) => {
    const entries = variantsByMime.get(mimeType);
    if (!entries) return [];
    const srcSet = [...entries]
      .sort(([left], [right]) => left - right)
      .map(([width, src]) => `${src} ${width}w`)
      .join(", ");
    return srcSet ? [{ mimeType, srcSet }] : [];
  });
  const matchingSource = sources.find(({ mimeType }) => mimeType === media.mimeType);

  return {
    fallback: {
      src: media.url,
      ...(matchingSource ? { sizes: layout.sizes, srcSet: matchingSource.srcSet } : {})
    },
    ...layout,
    sources
  };
}
