"use client";

import { useEffect, useRef, useState } from "react";

import type { SelectedPublicMedia } from "../../lib/public-media";
import { CmsMedia } from "./cms-media";
import { EmptyMedia } from "./empty-media";

export function mediaAfterRuntimeFailure(
  media: SelectedPublicMedia | null,
  failedSrc: string | null
): SelectedPublicMedia | null {
  if (!media || media.status === "missing" || media.src !== failedSrc) return media;
  return {
    aspectRatio: media.aspectRatio,
    label: media.alt,
    status: "missing"
  };
}

export function mediaFailureDetectedAfterHydration(
  media: SelectedPublicMedia | null,
  image: Pick<HTMLImageElement, "complete" | "naturalWidth"> | null
) {
  return media?.status === "ready" && image?.complete && image.naturalWidth === 0
    ? media.src
    : null;
}

export function ResilientCmsMedia({
  media,
  preserveDecorativeSpace = false,
  priority = false,
  sizes
}: Readonly<{
  media: SelectedPublicMedia | null;
  preserveDecorativeSpace?: boolean;
  priority?: boolean;
  sizes: string;
}>) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const current = mediaAfterRuntimeFailure(media, failedSrc);
  const failedReadyMedia = media?.status === "ready" && current?.status === "missing";

  useEffect(() => {
    const failedAfterHydration = mediaFailureDetectedAfterHydration(media, imageRef.current);
    if (failedAfterHydration) setFailedSrc(failedAfterHydration);
  }, [media]);

  if (failedReadyMedia) {
    if (media.decorative && !preserveDecorativeSpace) return null;
    return (
      <EmptyMedia
        aspectRatio={current.aspectRatio}
        decorative={media.decorative}
        label={current.label}
      />
    );
  }

  return (
    <CmsMedia
      imageRef={imageRef}
      media={current}
      onError={() => {
        if (media?.status === "ready") setFailedSrc(media.src);
      }}
      priority={priority}
      sizes={sizes}
    />
  );
}
