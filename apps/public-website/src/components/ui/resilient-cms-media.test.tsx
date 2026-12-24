import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ReadyPublicMedia } from "../../lib/public-media";
import {
  mediaAfterRuntimeFailure,
  mediaFailureDetectedAfterHydration,
  ResilientCmsMedia
} from "./resilient-cms-media.client";

const readyMedia: ReadyPublicMedia = {
  alt: "Taskedin dashboard",
  aspectRatio: "1600 / 900",
  decorative: false,
  height: 900,
  id: "dashboard",
  mimeType: "image/png",
  sources: [],
  src: "https://cdn.taskedin.test/dashboard.png",
  status: "ready",
  width: 1600
};

describe("ResilientCmsMedia", () => {
  it("keeps the server-rendered ready image before any runtime failure", () => {
    const markup = renderToStaticMarkup(<ResilientCmsMedia media={readyMedia} sizes="100vw" />);

    expect(markup).toContain('data-media-id="dashboard"');
    expect(markup).toContain('src="https://cdn.taskedin.test/dashboard.png"');
    expect(markup).not.toContain('data-media-state="missing"');
  });

  it("replaces only a failure for the current primary source", () => {
    expect(mediaAfterRuntimeFailure(readyMedia, "https://cdn.taskedin.test/old.png")).toBe(
      readyMedia
    );
    expect(mediaAfterRuntimeFailure(readyMedia, "https://cdn.taskedin.test/dashboard.png")).toEqual(
      {
        aspectRatio: "1600 / 900",
        label: "Taskedin dashboard",
        status: "missing"
      }
    );
  });

  it("detects an eager image that failed before React hydration attached its error handler", () => {
    expect(
      mediaFailureDetectedAfterHydration(readyMedia, { complete: true, naturalWidth: 0 })
    ).toBe(readyMedia.src);
    expect(
      mediaFailureDetectedAfterHydration(readyMedia, { complete: true, naturalWidth: 1600 })
    ).toBeNull();
    expect(
      mediaFailureDetectedAfterHydration(readyMedia, { complete: false, naturalWidth: 0 })
    ).toBeNull();
  });

  it("retries a replacement at the same URL after a cached image failure", () => {
    const before = { ...readyMedia, imageRevision: 100 };
    const replacement = { ...before, imageRevision: 101 };
    const failure = mediaFailureDetectedAfterHydration(before, { complete: true, naturalWidth: 0 });
    expect(mediaAfterRuntimeFailure(before, failure)?.status).toBe("missing");
    expect(mediaAfterRuntimeFailure(replacement, failure)).toBe(replacement);
  });
});
