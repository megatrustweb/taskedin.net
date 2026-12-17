// The preview iframe is as tall as the whole page. Its actual visible edges
// belong to the editor window, and its CSS pixels are scaled by the zoom.
export interface DragViewport {
  frameTop: number;
  visibleTop: number;
  visibleBottom: number;
  zoom: number;
}

export function isDragViewport(value: unknown): value is DragViewport {
  if (!value || typeof value !== "object") return false;
  const { frameTop, visibleTop, visibleBottom, zoom } = value as Partial<DragViewport>;
  return (
    typeof frameTop === "number" &&
    Number.isFinite(frameTop) &&
    typeof visibleTop === "number" &&
    Number.isFinite(visibleTop) &&
    visibleTop >= 0 &&
    typeof visibleBottom === "number" &&
    Number.isFinite(visibleBottom) &&
    visibleBottom > visibleTop &&
    typeof zoom === "number" &&
    zoom >= 0.1 &&
    zoom <= 1
  );
}

// A slot is the position of the lifted block's top after inserting it at
// this index. Measuring the original boxes avoids feedback from transitions.
export function insertionSlots(boxes: readonly { top: number; bottom: number }[], from: number) {
  const lifted = boxes[from];
  if (!lifted) return [];
  return boxes.map((box, index) =>
    index <= from ? box.top - lifted.top : box.bottom - lifted.bottom
  );
}

export function nearestSlot(slots: readonly number[], delta: number, from: number) {
  let index = from;
  while (index < slots.length - 1 && delta > (slots[index]! + slots[index + 1]!) / 2) index++;
  while (index > 0 && delta < (slots[index]! + slots[index - 1]!) / 2) index--;
  return index;
}

export function shiftForSibling(index: number, from: number, to: number, height: number) {
  if (from < index && index <= to) return -height;
  if (to <= index && index < from) return height;
  return 0;
}

export function edgeScroll(y: number, view: DragViewport, elapsed: number) {
  const band = Math.min(96, (view.visibleBottom - view.visibleTop) / 4);
  const above = Math.max(0, band - (y - view.visibleTop));
  const below = Math.max(0, band - (view.visibleBottom - y));
  const intensity = Math.min(1, Math.max(above, below) / band);
  return Math.sign(below - above) * intensity ** 2 * Math.min(32, elapsed) * 0.95;
}

export function wheelPixels(mode: number, delta: number, page: number) {
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? page : 1);
  return Math.max(-240, Math.min(240, pixels));
}
