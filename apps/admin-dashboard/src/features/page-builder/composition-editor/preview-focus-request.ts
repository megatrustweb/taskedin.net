import type { PreviewWidgetLayout } from "./types";

export interface PreviewFocusRequest {
  sectionId: string;
  token: number;
}

export function nextPreviewFocusRequest(
  sectionId: string,
  currentToken: number
): PreviewFocusRequest {
  return { sectionId, token: currentToken + 1 };
}

export function resolvePreviewFocusClearance(toolbarBottom: number): number | null {
  return Number.isFinite(toolbarBottom) && toolbarBottom > 0 ? toolbarBottom : null;
}

export interface PreviewAnchor {
  sectionId: string;
  progress: number;
  screenY: number;
}

// A wheel scroll can move the reader many sections away from the editing selection.
// Keep the point under the center of the unobscured preview, or the closest visible
// section edge if that point falls in a gap.
export function capturePreviewAnchor({
  layouts,
  frameTop,
  toolbarBottom,
  viewportBottom,
  focusedId,
  zoom
}: {
  layouts: Record<string, PreviewWidgetLayout>;
  frameTop: number;
  toolbarBottom: number;
  viewportBottom: number;
  focusedId?: string;
  zoom: number;
}): PreviewAnchor | null {
  if (frameTop >= toolbarBottom || toolbarBottom >= viewportBottom) return null;
  const center = (toolbarBottom + viewportBottom) / 2;
  let nearest: PreviewAnchor | null = null;
  for (const [sectionId, layout] of Object.entries(layouts)) {
    const top = frameTop + layout.top * zoom;
    const height = layout.height * zoom;
    if (height <= 0 || top >= viewportBottom || top + height <= toolbarBottom) continue;
    // Preserve a deliberate sidebar jump even when the focused section is short.
    if (sectionId === focusedId && Math.abs(top - toolbarBottom) <= 2) {
      return { sectionId, progress: 0, screenY: toolbarBottom };
    }
    const screenY = Math.min(top + height, Math.max(top, center));
    if (!nearest || Math.abs(screenY - center) < Math.abs(nearest.screenY - center)) {
      nearest = { sectionId, progress: (screenY - top) / height, screenY };
    }
  }
  return nearest;
}

export function previewAnchorScrollTop(
  anchor: PreviewAnchor,
  layout: PreviewWidgetLayout | undefined,
  frameDocumentTop: number,
  zoom: number
): number | null {
  if (!layout || layout.height <= 0) return null;
  const point = layout.top + layout.height * anchor.progress;
  return Math.max(0, frameDocumentTop + point * zoom - anchor.screenY);
}

// A shorter document clamps the browser to the bottom during the same commit.
// Any other scroll movement is intentional and should cancel the correction.
export function previewScrollUnchanged(
  previous: number,
  current: number,
  maximum: number
): boolean {
  return Math.abs(current - Math.min(previous, Math.max(0, maximum))) <= 1;
}

export function resolvePreviewFocusTarget({
  consumedToken,
  layout,
  offset,
  request,
  stageDocumentTop,
  zoom
}: Readonly<{
  consumedToken: number;
  layout?: PreviewWidgetLayout;
  offset: number;
  request: PreviewFocusRequest | null;
  stageDocumentTop: number;
  zoom: number;
}>): { token: number; top: number } | null {
  if (!request || request.token <= consumedToken || !layout) return null;
  return {
    token: request.token,
    top: Math.max(0, stageDocumentTop + layout.top * zoom - offset)
  };
}
