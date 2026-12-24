const overlays: symbol[] = [];
const lockListeners = new Set<(locked: boolean) => void>();
let previousOverflow = "";

export function pageScrollLocked() {
  return overlays.length > 0;
}

export function onPageScrollLockChange(listener: (locked: boolean) => void) {
  lockListeners.add(listener);
  return () => lockListeners.delete(listener);
}

export function hasOpenOverlay() {
  return pageScrollLocked() || Boolean(document.querySelector("dialog[open]"));
}

// The drawer and portal are independent React subtrees. In particular, crossing
// a breakpoint may unmount the drawer before a dialog releases its own lock.
export function acquireOverlayLock() {
  const token = Symbol();
  if (!overlays.length) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  overlays.push(token);
  if (overlays.length === 1) {
    for (const listener of lockListeners) listener(true);
  }
  const isTopmost = () => overlays.at(-1) === token && !document.querySelector("dialog[open]");
  return {
    isTopmost,
    consumeEscape(
      event: Pick<
        KeyboardEvent,
        "key" | "isComposing" | "repeat" | "defaultPrevented" | "preventDefault"
      >
    ) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !isTopmost())
        return false;
      // Holding Escape across two deadlines must not dismiss the next dialog.
      event.preventDefault();
      return !event.repeat;
    },
    release() {
      const index = overlays.indexOf(token);
      if (index === -1) return;
      overlays.splice(index, 1);
      if (!overlays.length) {
        document.body.style.overflow = previousOverflow;
        for (const listener of lockListeners) listener(false);
      }
    }
  };
}
