import {
  boundedFeatureWheelIndex,
  featureWheelScrollProgress
} from "./feature-option-wheel.client";

const ABOUT_TIMELINE_EDGE_HOLD_STEPS = 1;
export function aboutTimelineCardShift(
  index: number,
  selectionProgress: number,
  itemCount: number,
  stepPx = 176
) {
  const safeCount = Math.max(1, Math.trunc(itemCount));
  const safeProgress = Number.isFinite(selectionProgress)
    ? Math.max(0, Math.min(1, selectionProgress))
    : 0;
  const safeStep = Number.isFinite(stepPx) ? Math.max(0, stepPx) : 0;
  const selectionPosition = safeProgress * Math.max(0, safeCount - 1);
  return Math.round((index - selectionPosition) * safeStep * 1000) / 1000;
}

export function aboutTimelineIndexForKey(
  current: number,
  key: string,
  length: number,
  direction: "ltr" | "rtl"
) {
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, length - 1);
  if (key === "ArrowUp") return boundedFeatureWheelIndex(current, -1, length);
  if (key === "ArrowDown") return boundedFeatureWheelIndex(current, 1, length);
  if (key === "ArrowLeft") {
    return boundedFeatureWheelIndex(current, direction === "rtl" ? 1 : -1, length);
  }
  if (key === "ArrowRight") {
    return boundedFeatureWheelIndex(current, direction === "rtl" ? -1 : 1, length);
  }
  return current;
}

export function aboutTimelineScrollProgress({
  itemCount,
  stageHeight,
  stageTop,
  viewportHeight
}: Readonly<{
  itemCount: number;
  stageHeight: number;
  stageTop: number;
  viewportHeight: number;
}>) {
  return featureWheelScrollProgress({
    edgeHoldSteps: ABOUT_TIMELINE_EDGE_HOLD_STEPS,
    headerOffset: 0,
    itemCount,
    stageHeight,
    stageTop,
    viewportHeight
  });
}

export function aboutTimelineScrollTarget({
  index,
  itemCount,
  stageDocumentTop,
  stageHeight,
  viewportHeight
}: Readonly<{
  index: number;
  itemCount: number;
  stageDocumentTop: number;
  stageHeight: number;
  viewportHeight: number;
}>) {
  const safeCount = Math.max(1, itemCount);
  const safeIndex = Math.max(0, Math.min(safeCount - 1, Math.trunc(index)));
  const scrollRange = Math.max(1, stageHeight - viewportHeight);
  const selectionSteps = Math.max(0, safeCount - 1);
  const totalSteps = selectionSteps + ABOUT_TIMELINE_EDGE_HOLD_STEPS * 2;
  const stepRange = totalSteps > 0 ? scrollRange / totalSteps : 0;
  const selectionRange = selectionSteps * stepRange;
  const selectionOffset =
    ABOUT_TIMELINE_EDGE_HOLD_STEPS * stepRange +
    (safeIndex / Math.max(1, selectionSteps)) * selectionRange;
  return Math.round(stageDocumentTop + selectionOffset);
}

export function timelineMilestone(index: number, progress: number, length: number, height: number) {
  const position = progress * Math.max(length - 1, 0);
  const center = length <= 4 ? (length - 1) / 2 : Math.max(1.5, Math.min(length - 2.5, position));
  const distance = Math.abs(index - center);
  const opacity = Math.max(0, 1 - Math.abs(index - position));
  return {
    shift: aboutTimelineCardShift(index, center / Math.max(length - 1, 1), length, height / 4),
    marker: Math.min(1, Math.max(0, (2 - distance) * 2)),
    card: opacity * opacity * (3 - 2 * opacity)
  };
}

export function paintMilestones(rail: HTMLOListElement | null, progress: number) {
  if (!rail) return;
  const height = rail.clientHeight;
  const items = rail.children;
  for (let index = 0; index < items.length; index++) {
    const item = items[index] as HTMLElement;
    const { shift, marker, card } = timelineMilestone(index, progress, items.length, height);
    item.style.setProperty("--about-timeline-card-shift", shift + "px");
    item.style.setProperty("--about-marker-opacity", marker.toFixed(3));
    item.style.setProperty("--about-card-opacity", card.toFixed(3));
    item.style.setProperty("--about-marker-visibility", marker ? "visible" : "hidden");
    item.style.setProperty("--about-panel-visibility", card ? "visible" : "hidden");
  }
}
