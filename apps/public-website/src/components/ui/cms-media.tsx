import type { PublicMediaVariant } from "@taskedin/shared-types-validation";
import { isPublicMediaVariantMimeType } from "@taskedin/shared-types-validation/public-media-values";
import type { CSSProperties, ReactEventHandler, Ref } from "react";

import type { ReadyPublicMedia, SelectedPublicMedia } from "../../lib/public-media";
import { responsivePublicRaster } from "../../lib/responsive-public-raster";
import { EmptyMedia } from "./empty-media";

const safeAspectRatioPattern = /^([1-9]\d{0,4}) \/ ([1-9]\d{0,4})$/;

function mediaStyle(media: ReadyPublicMedia): CSSProperties {
  const aspectRatio = safeAspectRatioPattern.test(media.aspectRatio) ? media.aspectRatio : "4 / 3";
  const focalPoint = media.focalPoint;
  const hasSafeFocalPoint =
    focalPoint &&
    Number.isFinite(focalPoint.x) &&
    Number.isFinite(focalPoint.y) &&
    focalPoint.x >= 0 &&
    focalPoint.x <= 1 &&
    focalPoint.y >= 0 &&
    focalPoint.y <= 1;

  return {
    aspectRatio,
    ...(hasSafeFocalPoint
      ? { objectPosition: `${focalPoint.x * 100}% ${focalPoint.y * 100}%` }
      : {})
  };
}

function safeSource(source: ReadyPublicMedia["sources"][number]): source is {
  mimeType: PublicMediaVariant["mimeType"];
  srcSet: string;
} {
  return isPublicMediaVariantMimeType(source.mimeType);
}

export function CmsMedia({
  imageRef,
  media,
  onError,
  priority = false,
  sizes
}: Readonly<{
  imageRef?: Ref<HTMLImageElement>;
  media: SelectedPublicMedia | null;
  onError?: ReactEventHandler<HTMLImageElement>;
  priority?: boolean;
  sizes: string;
}>) {
  if (!media) return null;
  if (media.status === "missing") {
    return <EmptyMedia aspectRatio={media.aspectRatio} label={media.label} />;
  }

  const safeSources = responsivePublicRaster(media, sizes).sources.filter(safeSource);

  return (
    <picture className="cms-media" data-media-id={media.id}>
      {safeSources.map((source) => (
        <source key={source.mimeType} sizes={sizes} srcSet={source.srcSet} type={source.mimeType} />
      ))}
      <img
        alt={media.alt}
        aria-description={media.caption && media.caption !== media.alt ? media.caption : undefined}
        aria-hidden={media.decorative || undefined}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        height={media.height}
        loading={priority ? "eager" : "lazy"}
        onError={onError}
        ref={imageRef}
        sizes={sizes}
        src={media.src}
        style={mediaStyle(media)}
        width={media.width}
      />
    </picture>
  );
}
