import { edgeScroll, isDragViewport, wheelPixels, type DragViewport } from "./preview-drag-layout";
import { createDragSurface, type DragSurface } from "./preview-drag-surface";

interface SectionDrag {
  surface: DragSurface;
  handle: HTMLElement;
  pointer: {
    id: number;
    startX: number;
    startY: number;
    screenY: number;
    x: number;
    y: number;
  } | null;
}

type DragMessage =
  | { type: "taskedin:preview-sort" | "taskedin:preview-reorder"; activeId: string; overId: string }
  | { type: "taskedin:preview-wheel-release"; deltaY: number };

export function installPreviewDrag(
  root: HTMLElement,
  viewport: () => unknown,
  send: (message: DragMessage) => void
) {
  const view = (): DragViewport => {
    const value = viewport();
    return isDragViewport(value)
      ? value
      : { frameTop: 0, zoom: 1, visibleTop: 0, visibleBottom: window.innerHeight };
  };
  let drag: SectionDrag | null = null;
  let sidebar: DragSurface | null = null;
  let frame = 0;
  let last = 0;
  let lastWheel = -Infinity;

  function announce(surface: DragSurface) {
    const live = root.querySelector<HTMLElement>("[data-preview-position]");
    if (!live) return;
    const ar = root.dataset.adminLocale === "ar";
    const format = new Intl.NumberFormat(ar ? "ar" : "en");
    const order = format.format(surface.over + 1);
    const count = format.format(surface.ids.length);
    live.textContent = ar
      ? `موضع القسم ${order} من ${count}`
      : `Section position ${order} of ${count}`;
  }

  const hint = (surface: DragSurface) => {
    send({
      type: "taskedin:preview-sort",
      activeId: surface.activeId,
      overId: surface.ids[surface.over]!
    });
    announce(surface);
  };

  function place() {
    if (!drag?.pointer) return;
    const { pointer, surface } = drag;
    const current = view();
    const prior = surface.over;
    surface.move(
      pointer.x - pointer.startX,
      (pointer.y - current.frameTop) / current.zoom - pointer.startY
    );
    if (prior !== surface.over) hint(surface);
  }

  function step(now: number) {
    frame = 0;
    if (!drag?.pointer) return;
    place();
    const current = view();
    const deltaY = edgeScroll(drag.pointer.y, current, last ? now - last : 16);
    last = now;
    if (!deltaY) return;
    // The parent also contains page metadata and actions. Stop at the first
    // and last usable insertion point instead of dragging off the canvas.
    const { surface } = drag;
    const anchor = (surface.targetY + drag.pointer.startY) * current.zoom + current.frameTop;
    if (deltaY < 0 && surface.over === 0 && anchor >= current.visibleTop + 20) return;
    if (
      deltaY > 0 &&
      surface.over === surface.ids.length - 1 &&
      anchor <= current.visibleBottom - 20
    )
      return;
    // Keep manual wheel input in control, including scrolling against an edge.
    if (now - lastWheel > 160) send({ type: "taskedin:preview-wheel-release", deltaY });
    schedule();
  }

  function schedule() {
    if (!frame && drag?.pointer) frame = requestAnimationFrame(step);
  }

  function finish(commit: boolean) {
    if (!drag) return;
    const { surface, handle, pointer } = drag;
    if (pointer && commit) place();
    drag = null;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    handle.removeAttribute("data-pointer-held");
    handle.setAttribute("aria-pressed", "false");
    // The browser releases pointer capture on pointerup/cancel. In particular,
    // retain it through Escape so releasing over another block can't select it.
    window.removeEventListener("wheel", wheel, true);
    surface.clear();
    if (commit && surface.from !== surface.over) {
      send({
        type: "taskedin:preview-reorder",
        activeId: surface.activeId,
        overId: surface.ids[surface.over]!
      });
    } else {
      send({ type: "taskedin:preview-sort", activeId: surface.activeId, overId: surface.activeId });
    }
  }

  const cancel = () => finish(false);
  const wheel = (event: WheelEvent) => {
    if (!drag?.pointer || event.ctrlKey || !event.deltaY) return;
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
    lastWheel = performance.now();
    send({
      type: "taskedin:preview-wheel-release",
      deltaY: wheelPixels(event.deltaMode, event.deltaY, view().visibleBottom)
    });
    schedule();
  };

  function begin(target: EventTarget | null, event?: PointerEvent) {
    if (drag || sidebar || !(target instanceof Element)) return;
    const handle = target.closest<HTMLElement>("[data-preview-drag]");
    const id = handle?.closest<HTMLElement>("[data-page-widget-id]")?.dataset.pageWidgetId;
    if (!handle || !id) return;
    const surface = createDragSurface(root, id);
    if (!surface) return;
    const current = view();
    drag = {
      surface,
      handle,
      pointer: event
        ? {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            screenY: event.screenY,
            x: event.clientX,
            y: event.clientY * current.zoom + current.frameTop
          }
        : null
    };
    handle.setAttribute("aria-pressed", "true");
    if (event) {
      handle.setAttribute("data-pointer-held", "true");
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        cancel();
        return;
      }
      window.addEventListener("wheel", wheel, { capture: true, passive: false });
    }
    hint(surface);
  }

  function down(event: PointerEvent) {
    if (event.button || !event.isPrimary || !event.isTrusted) return;
    begin(event.target, event);
  }

  function move(event: PointerEvent) {
    const pointer = drag?.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    // A pointer can stay physically still while the parent scrolls the scaled frame.
    pointer.y += event.screenY - pointer.screenY;
    pointer.screenY = event.screenY;
    pointer.x = event.clientX;
    schedule();
  }

  function end(event: PointerEvent) {
    if (event.pointerId === drag?.pointer?.id) finish(event.type === "pointerup");
  }

  function key(event: KeyboardEvent) {
    if (!event.isTrusted || event.isComposing) return;
    if (drag && event.key === "Escape") {
      event.preventDefault();
      cancel();
      return;
    }
    if (
      drag?.pointer ||
      !(event.target instanceof Element) ||
      !event.target.closest("[data-preview-drag]")
    )
      return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) {
        if (drag) finish(true);
        else begin(event.target);
      }
      return;
    }
    if (!drag) return;
    if (event.key === "Tab") return cancel();
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const { surface } = drag;
    const next = surface.ids[surface.over + (event.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    surface.place(next);
    hint(surface);
    const current = view();
    const y = surface.targetY * current.zoom + current.frameTop;
    if (y < current.visibleTop || y > current.visibleBottom - 50)
      send({ type: "taskedin:preview-wheel-release", deltaY: y - current.visibleTop - 20 });
  }

  function mirror(event: Event) {
    if (drag) return;
    const { activeId, overId } = (event as CustomEvent<{ activeId: string; overId: string }>)
      .detail;
    if (sidebar && (sidebar.activeId !== activeId || !overId)) {
      sidebar.clear();
      sidebar = null;
    }
    if (!activeId || !overId) return;
    sidebar ??= createDragSurface(root, activeId);
    sidebar?.place(overId);
  }

  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", end);
  root.addEventListener("pointercancel", end);
  root.addEventListener("lostpointercapture", end);
  root.addEventListener("preview-list-sort", mirror);
  window.addEventListener("keydown", key, true);
  window.addEventListener("blur", cancel);
  window.addEventListener("taskedin:preview-viewport", schedule);
  return () => {
    cancel();
    sidebar?.clear();
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", end);
    root.removeEventListener("pointercancel", end);
    root.removeEventListener("lostpointercapture", end);
    root.removeEventListener("preview-list-sort", mirror);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("blur", cancel);
    window.removeEventListener("taskedin:preview-viewport", schedule);
  };
}
