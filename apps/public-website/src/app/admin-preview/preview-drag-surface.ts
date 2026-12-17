import { insertionSlots, nearestSlot, shiftForSibling } from "./preview-drag-layout";

export function createDragSurface(root: HTMLElement, activeId: string) {
  const elements = Array.from(
    root.querySelectorAll<HTMLElement>(".admin-preview-widget-boundary[data-page-widget-id]")
  );
  const ids = elements.map((element) => element.dataset.pageWidgetId ?? "");
  const from = ids.indexOf(activeId);
  const lifted = elements[from];
  if (!lifted || elements.length < 2) return null;

  const boxes = elements.map((element) => element.getBoundingClientRect());
  const slots = insertionSlots(boxes, from);
  const height = boxes[from]!.height;
  let over = from;
  root.classList.add("is-sorting-sections");
  lifted.classList.add("is-dragging-section");

  const setTarget = (index: number) => {
    if (index === over) return;
    over = index;
    elements.forEach((element, position) => {
      if (position === from) return;
      const offset = shiftForSibling(position, from, over, height);
      element.style.translate = offset ? `0 ${offset}px` : "";
    });
  };

  const snap = (index: number) => {
    setTarget(index);
    lifted.style.translate = `0 ${slots[index]}px`;
  };

  return {
    activeId,
    from,
    ids,
    get over() {
      return over;
    },
    get targetY() {
      return boxes[from]!.top + slots[over]!;
    },
    move(x: number, y: number) {
      const offset = Math.max(slots[0]!, Math.min(slots[slots.length - 1]!, y));
      lifted.style.translate = `${Math.max(-42, Math.min(42, x))}px ${offset}px`;
      setTarget(nearestSlot(slots, offset, from));
    },
    place(overId: string) {
      const index = ids.indexOf(overId);
      if (index >= 0) snap(index);
    },
    clear() {
      root.classList.remove("is-sorting-sections");
      lifted.classList.remove("is-dragging-section");
      elements.forEach((element) => element.style.removeProperty("translate"));
    }
  };
}

export type DragSurface = NonNullable<ReturnType<typeof createDragSurface>>;
