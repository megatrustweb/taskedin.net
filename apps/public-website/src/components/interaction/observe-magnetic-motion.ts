import type * as MagneticEffects from "./magnetic-effects";

// Keep the server markup independent of the pointer. A hybrid device can
// gain or lose hover support while an import is pending.
export function observeMagneticMotion(start: (effects: typeof MagneticEffects) => () => void) {
  const capable = window.matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
  );
  let stop: (() => void) | undefined;
  let disposed = false;
  function sync() {
    if (!capable.matches) {
      stop?.();
      stop = undefined;
      return;
    }
    void import("./magnetic-effects").then(
      (effects) => {
        if (!disposed && capable.matches && !stop) stop = start(effects);
      },
      // Keep the static artwork usable if this optional chunk is unavailable.
      () => undefined
    );
  }
  sync();
  capable.addEventListener("change", sync);
  return () => {
    disposed = true;
    capable.removeEventListener("change", sync);
    stop?.();
  };
}
