"use client";

import { useEffect, useRef, useState } from "react";

import type { ReadyPublicMedia, SelectedPublicMedia } from "../../lib/public-media";
import { CmsMedia } from "./cms-media";
import { EmptyMedia } from "./empty-media";

function failureKey(media: ReadyPublicMedia) {
  return media.imageRevision ? JSON.stringify([media.src, media.imageRevision]) : media.src;
}

export function mediaAfterRuntimeFailure(
  media: SelectedPublicMedia | null,
  failedKey: string | null
): SelectedPublicMedia | null {
  if (!media || media.status === "missing" || failureKey(media) !== failedKey) return media;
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
    ? failureKey(media)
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
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const current = mediaAfterRuntimeFailure(media, failedKey);
  const failedReadyMedia = media?.status === "ready" && current?.status === "missing";

  useEffect(() => {
    const failedAfterHydration = mediaFailureDetectedAfterHydration(media, imageRef.current);
    if (failedAfterHydration) setFailedKey(failedAfterHydration);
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
        if (media?.status === "ready") setFailedKey(failureKey(media));
      }}
      priority={priority}
      sizes={sizes}
    />
  );
}
