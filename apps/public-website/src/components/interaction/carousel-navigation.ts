const DEFAULT_AUTOPLAY_INTERVAL_MS = 6000;
const MIN_AUTOPLAY_INTERVAL_MS = 3000;
const MAX_AUTOPLAY_INTERVAL_MS = 60_000;
export type CarouselSelectionState = {
  activeIndex: number;
  announcementIndex: number | null;
};

export type CarouselSelectionSource = "autoplay" | "manual";
export type CarouselInteractionSource =
  | "manual-navigation"
  | "manual-scroll"
  | "pointer"
  | "transient-pause";

export function carouselStoppedAfterInteraction(
  current: boolean,
  stopAutoplayOnInteraction: boolean,
  source: CarouselInteractionSource
) {
  if (!stopAutoplayOnInteraction || source === "transient-pause") return current;
  return true;
}

export function carouselScrollSourceAfterAutoplayToggle(userStopped: boolean) {
  return userStopped ? ("autoplay" as const) : null;
}

export function carouselScrollSettleSource(programmaticSource: CarouselSelectionSource | null) {
  return programmaticSource === null ? ("manual" as const) : null;
}

export function carouselSelection(
  state: CarouselSelectionState,
  requestedIndex: number,
  source: CarouselSelectionSource
): CarouselSelectionState {
  return {
    activeIndex: requestedIndex,
    announcementIndex: source === "manual" ? requestedIndex : state.announcementIndex
  };
}

export function nextCarouselIndex(current: number, delta: number, length: number, wrap: boolean) {
  if (length <= 0) return 0;
  const candidate = current + delta;
  if (!wrap) return Math.min(length - 1, Math.max(0, candidate));
  return ((candidate % length) + length) % length;
}

export function carouselLogicalIndex(physicalIndex: number, length: number) {
  return nextCarouselIndex(physicalIndex, 0, length, true);
}

export function carouselMiddleIndex(logicalIndex: number, length: number) {
  if (length <= 0) return 0;
  return length + carouselLogicalIndex(logicalIndex, length);
}

export function nearestCarouselPhysicalIndex(
  currentPhysicalIndex: number,
  requestedLogicalIndex: number,
  length: number
) {
  if (length <= 0) return 0;
  const logicalIndex = carouselLogicalIndex(requestedLogicalIndex, length);
  const candidates = [logicalIndex, length + logicalIndex, length * 2 + logicalIndex];
  return candidates.reduce((nearest, candidate) =>
    Math.abs(candidate - currentPhysicalIndex) < Math.abs(nearest - currentPhysicalIndex)
      ? candidate
      : nearest
  );
}

export function recenteredCarouselPhysicalIndex(physicalIndex: number, length: number) {
  if (length <= 0) return 0;
  return physicalIndex < length || physicalIndex >= length * 2
    ? carouselMiddleIndex(physicalIndex, length)
    : physicalIndex;
}

export function instantCarouselScroll(
  rail: { scrollTo(options: ScrollToOptions): void },
  left: number
) {
  rail.scrollTo({ behavior: "instant", left });
}

export function closestCarouselSlideIndex(containerStart: number, slideStarts: readonly number[]) {
  if (slideStarts.length === 0) return 0;
  let closestIndex = 0;
  let closestDistance = Number.POSITIVE_INFINITY;
  slideStarts.forEach((start, index) => {
    const distance = Math.abs(start - containerStart);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  return closestIndex;
}

export function carouselEdgeAlignmentDelta(
  containerEdge: number,
  slideEdge: number,
  inset: number,
  direction: "ltr" | "rtl"
) {
  const alignmentInset = Number.isFinite(inset) ? Math.max(0, inset) : 0;
  return direction === "rtl"
    ? slideEdge - containerEdge + alignmentInset
    : slideEdge - containerEdge - alignmentInset;
}

export function carouselAlignmentInset(rail: HTMLElement) {
  const value = window.getComputedStyle(rail).getPropertyValue("--carousel-alignment-inset").trim();
  const inset = Number.parseFloat(value);
  return Number.isFinite(inset) ? Math.max(0, inset) : 0;
}

export function carouselAutoplayInterval(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_AUTOPLAY_INTERVAL_MS;
  return Math.min(MAX_AUTOPLAY_INTERVAL_MS, Math.max(MIN_AUTOPLAY_INTERVAL_MS, value));
}

export function carouselIndexForKey(
  current: number,
  key: string,
  length: number,
  direction: "ltr" | "rtl"
) {
  if (key === "Home") return 0;
  if (key === "End") return Math.max(0, length - 1);
  if (key === "ArrowRight")
    return nextCarouselIndex(current, direction === "rtl" ? -1 : 1, length, true);
  if (key === "ArrowLeft")
    return nextCarouselIndex(current, direction === "rtl" ? 1 : -1, length, true);
  return current;
}

export function carouselArrowGlyphs(direction: "ltr" | "rtl") {
  return direction === "rtl"
    ? ({ next: "‹", previous: "›" } as const)
    : ({ next: "›", previous: "‹" } as const);
}

export function shouldRenderAutoplayControl(
  autoplay: boolean,
  ready: boolean,
  autoplayState: "disabled" | "paused" | "playing" | "stopped"
) {
  return autoplay && ready && autoplayState !== "disabled";
}

export function shouldScrollCarousel(ready: boolean, previousIndex: number, activeIndex: number) {
  return ready && previousIndex !== activeIndex;
}

export function shouldInitializeCarousel({
  cardCount,
  inViewport,
  ready
}: Readonly<{ cardCount: number; inViewport: boolean; ready: boolean }>) {
  return ready && inViewport && cardCount > 0;
}
