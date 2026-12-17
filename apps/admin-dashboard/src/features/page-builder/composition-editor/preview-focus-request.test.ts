import { describe, expect, it } from "vitest";

import {
  capturePreviewAnchor,
  nextPreviewFocusRequest,
  previewAnchorScrollTop,
  previewScrollUnchanged,
  resolvePreviewFocusClearance,
  resolvePreviewFocusTarget
} from "./preview-focus-request";

const input = {
  request: { sectionId: "section-2", token: 5 },
  consumedToken: 4,
  layout: { top: 800, height: 300 },
  stageDocumentTop: 1200,
  zoom: 0.5,
  offset: 112
};

describe("preview focus requests", () => {
  it("creates a request with the next stable token", () => {
    expect(nextPreviewFocusRequest("section-2", 4)).toEqual({
      sectionId: "section-2",
      token: 5
    });
  });

  it("resolves an unconsumed request only when its layout is available", () => {
    expect(
      resolvePreviewFocusTarget({
        ...input,
        request: null
      })
    ).toBeNull();
    expect(resolvePreviewFocusTarget(input)).toEqual({ token: 5, top: 1488 });
    expect(resolvePreviewFocusTarget({ ...input, consumedToken: 5 })).toBeNull();
    expect(resolvePreviewFocusTarget({ ...input, layout: undefined })).toBeNull();
  });

  it("waits for the measured toolbar bottom and uses it as the visible-section boundary", () => {
    expect(resolvePreviewFocusClearance(0)).toBeNull();
    expect(resolvePreviewFocusClearance(Number.NaN)).toBeNull();
    expect(resolvePreviewFocusClearance(218)).toBe(218);
  });
});

describe("device switch viewport anchors", () => {
  const view = {
    layouts: {
      hero: { top: 0, height: 800 },
      wheel: { top: 800, height: 1600 },
      pricing: { top: 2400, height: 900 }
    },
    frameTop: -480,
    toolbarBottom: 120,
    viewportBottom: 920,
    zoom: 0.5,
    focusedId: "hero"
  };

  it("follows the visible section after scrolling away from the sidebar selection", () => {
    const anchor = capturePreviewAnchor(view);
    expect(anchor).toEqual({ sectionId: "wheel", progress: 0.75, screenY: 520 });
    expect(previewAnchorScrollTop(anchor!, { top: 2000, height: 4000 }, 800, 0.9)).toBe(4780);
  });

  it("preserves a short section explicitly aligned under the toolbar", () => {
    expect(
      capturePreviewAnchor({
        ...view,
        frameTop: -279,
        focusedId: "wheel",
        layouts: {
          wheel: { top: 800, height: 200 },
          pricing: { top: 1000, height: 1200 }
        }
      })
    ).toEqual({ sectionId: "wheel", progress: 0, screenY: 120 });
  });

  it("uses the closest visible edge for a gap and ignores collapsed sections", () => {
    expect(
      capturePreviewAnchor({
        ...view,
        layouts: {
          hidden: { top: 2000, height: 0 },
          above: { top: 1400, height: 300 },
          below: { top: 2100, height: 450 }
        }
      })
    ).toEqual({ sectionId: "below", progress: 0, screenY: 570 });
  });

  it("leaves the metadata, offscreen preview and missing target alone", () => {
    expect(capturePreviewAnchor({ ...view, frameTop: 440 })).toBeNull();
    expect(capturePreviewAnchor({ ...view, frameTop: -2000 })).toBeNull();
    expect(previewAnchorScrollTop(capturePreviewAnchor(view)!, undefined, 800, 1)).toBeNull();
  });

  it("continues after a document clamp but yields to scrolling by hand", () => {
    expect(previewScrollUnchanged(12305, 10400, 10400)).toBe(true);
    expect(previewScrollUnchanged(12305, 10000, 10400)).toBe(false);
    expect(previewScrollUnchanged(420, 419.8, 12000)).toBe(true);
    expect(previewScrollUnchanged(420, 600, 12000)).toBe(false);
  });
});
