import {
  carouselAlignmentInset,
  carouselEdgeAlignmentDelta,
  carouselLogicalIndex,
  carouselMiddleIndex,
  carouselScrollSettleSource,
  closestCarouselSlideIndex,
  instantCarouselScroll,
  recenteredCarouselPhysicalIndex,
  type CarouselSelectionSource
} from "./carousel-navigation";

const SETTLE_FALLBACK_MS = 150;
const SNAP_TOLERANCE_PX = 1;
const HOLD_TO_CENTER_MS = 110;

type RailSettings = Readonly<{
  centered: boolean;
  snapDrag?: boolean;
  count: number;
  direction: "ltr" | "rtl";
  initialIndex: number;
  isDragging: () => boolean;
  loop: boolean;
  onManualScroll: () => void;
  onDragIndex?: (index: number) => void;
  onSettle: (index: number, source: CarouselSelectionSource) => void;
  onVisibleSlots?: (slots: number) => void;
}>;

export function carouselVisibleSlots(width: number, stride: number, gap: number) {
  if (stride < 1 || width <= 0 || !Number.isFinite(width + gap + stride)) return 0;
  return (width + gap) / stride;
}

export function carouselDeckCopies(count: number, visibleSlots: number, looping: boolean) {
  if (!looping || count <= 1) return [1];
  // The last-to-first transition must have a full viewport of content after
  // the first item of copy 2, even when the author selects just two cards.
  const trailing = Math.max(1, Math.ceil(visibleSlots / count));
  return Array.from({ length: 2 + trailing }, (_, index) => index);
}

export function lastFiniteSlide(count: number, visibleSlots: number) {
  return Math.max(0, count - Math.max(1, Math.floor(visibleSlots)));
}

// A signed stride covers both scrolling directions. Pull harder near the
// center while leaving the midpoint free to cross into the next slide.
export function magneticSlide(left: number, first: number, stride: number, last: number) {
  const index = Math.max(0, Math.min(last, Math.round((left - first) / stride)));
  const center = first + index * stride;
  const distance = left - center;
  const ratio = Math.min(0.5, Math.abs(distance / stride));
  return { index, center, left: center + distance * Math.sin(Math.PI * ratio) };
}

// Cache center geometry at the start of each mouse drag. Native gestures
// retain browser momentum and do not read slide geometry during scrolling.
export function connectCarouselRail(rail: HTMLElement, settings: RailSettings) {
  const { centered, count, direction, loop } = settings;
  const supportsScrollEnd = "onscrollend" in rail;
  let index = 0;
  let pending: CarouselSelectionSource | null = null;
  let frame = 0;
  let timer = 0;
  let scrolling = false;
  let visibleSlots = 0;
  let drag: { first: number; stride: number; offset: number; heldAt: number | null } | null = null;
  let hold = 0;
  function cancelHold() {
    if (hold) window.clearTimeout(hold);
    hold = 0;
  }

  function cancelSettle() {
    if (timer) window.clearTimeout(timer);
    if (frame) window.cancelAnimationFrame(frame);
    frame = timer = 0;
  }

  function alignment() {
    const container = rail.getBoundingClientRect();
    const inset = centered ? 0 : carouselAlignmentInset(rail);
    return (slide: Element) => {
      const box = slide.getBoundingClientRect();
      if (centered) return box.left + box.width / 2 - (container.left + container.width / 2);
      return carouselEdgeAlignmentDelta(
        direction === "rtl" ? container.right : container.left,
        direction === "rtl" ? box.right : box.left,
        inset,
        direction
      );
    };
  }

  function dragTo(left: number, behavior: ScrollBehavior) {
    if (!centered && !settings.snapDrag) return left;
    if (!drag) {
      const first = rail.children.item(0);
      const second = rail.children.item(1);
      if (!first || !second) return left;
      const delta = alignment();
      const start = delta(first);
      const stride = delta(second) - start;
      if (!Number.isFinite(stride) || Math.abs(stride) < 1) return left;
      drag = { first: rail.scrollLeft + start, stride, offset: 0, heldAt: null };
    }
    cancelHold();
    // A hold moves the rail independently of the mouse. Resume from its
    // actual position, including when a new movement interrupts the snap.
    if (drag.heldAt !== null) {
      drag.offset = rail.scrollLeft - drag.heldAt;
      drag.heldAt = null;
    }
    const next = magneticSlide(
      left + drag.offset,
      drag.first,
      drag.stride,
      rail.children.length - 1
    );
    if (index !== next.index) {
      index = next.index;
      settings.onDragIndex?.(carouselLogicalIndex(index, count));
    }
    hold = window.setTimeout(() => {
      hold = 0;
      if (drag && settings.isDragging()) {
        drag.heldAt = left;
        rail.scrollTo({ left: next.center, behavior });
      }
    }, HOLD_TO_CENTER_MS);
    return next.left;
  }

  function navigate(target: number, behavior: ScrollBehavior, source: CarouselSelectionSource) {
    const slide = rail.children.item(target);
    if (!slide) return;
    cancelSettle();
    index = target;
    pending = source;
    const left = rail.scrollLeft + alignment()(slide);
    if (behavior === "smooth") rail.scrollTo({ behavior, left });
    else instantCarouselScroll(rail, left);
    // A no-op scrollTo (e.g. the end of a finite rail) emits no scrollend.
    timer = window.setTimeout(settle, SETTLE_FALLBACK_MS);
  }

  function settle() {
    cancelSettle();
    if (settings.isDragging()) return;
    scrolling = false;
    const source = pending ?? "manual";
    const slide = rail.children.item(index);
    const delta = alignment();
    if (
      !loop &&
      settings.onVisibleSlots &&
      rail.scrollWidth - rail.clientWidth - Math.abs(rail.scrollLeft) <= SNAP_TOLERANCE_PX
    ) {
      index = lastFiniteSlide(count, visibleSlots);
    } else if (!pending || !slide || Math.abs(delta(slide)) > SNAP_TOLERANCE_PX) {
      index = closestCarouselSlideIndex(0, Array.from(rail.children, delta));
    }
    pending = null;
    const logical = carouselLogicalIndex(index, count);
    settings.onSettle(logical, source);
    if (!loop) return;
    const middle = recenteredCarouselPhysicalIndex(index, count);
    if (middle === index) return;
    // Show the aligned edge card for a frame before the invisible reset. A
    // newer pointer/keyboard command cancels this normalization.
    frame = window.requestAnimationFrame(() => navigate(middle, "instant", source));
  }

  function onScroll() {
    cancelSettle();
    if (settings.isDragging()) return;
    if (!scrolling && carouselScrollSettleSource(pending)) settings.onManualScroll();
    scrolling = true;
    if (!supportsScrollEnd) timer = window.setTimeout(settle, SETTLE_FALLBACK_MS);
  }

  function realign(logical: number) {
    const first = rail.children.item(0);
    const second = rail.children.item(1);
    if (settings.onVisibleSlots && first instanceof HTMLElement && second instanceof HTMLElement) {
      const styles = window.getComputedStyle(rail);
      const gap = Number.parseFloat(styles.columnGap) || 0;
      const padding =
        Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight);
      const stride = Math.abs(second.offsetLeft - first.offsetLeft);
      visibleSlots = carouselVisibleSlots(rail.clientWidth - padding, stride, gap);
      settings.onVisibleSlots(visibleSlots);
    }
    navigate(loop ? carouselMiddleIndex(logical, count) : logical, "instant", "autoplay");
  }

  rail.addEventListener("scroll", onScroll, { passive: true });
  rail.addEventListener("scrollend", settle);
  realign(Math.min(settings.initialIndex, count - 1));
  let width = rail.clientWidth;
  const resizeObserver =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          if (rail.clientWidth === width) return;
          width = rail.clientWidth;
          cancelHold();
          drag = null;
          realign(carouselLogicalIndex(index, count));
        });
  resizeObserver?.observe(rail);

  return {
    get index() {
      return index;
    },
    navigate,
    dragTo,
    beginManualScroll() {
      cancelHold();
      drag = null;
      cancelSettle();
      pending = null;
    },
    finishDrag(behavior: ScrollBehavior = "smooth") {
      cancelHold();
      if (drag) {
        drag = null;
        navigate(index, behavior, "manual");
        return;
      }
      cancelSettle();
      timer = window.setTimeout(settle, SETTLE_FALLBACK_MS);
    },
    resume() {
      if (scrolling) pending = "autoplay";
    },
    disconnect() {
      cancelHold();
      cancelSettle();
      resizeObserver?.disconnect();
      rail.removeEventListener("scroll", onScroll);
      rail.removeEventListener("scrollend", settle);
    }
  };
}
