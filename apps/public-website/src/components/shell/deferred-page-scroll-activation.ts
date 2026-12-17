export type PageScrollActivationEvent = {
  pointerType?: string;
  type: "pointermove" | "wheel";
};

export type PageScrollActivationTarget = {
  addEventListener: (
    type: PageScrollActivationEvent["type"],
    listener: (event: PageScrollActivationEvent) => void,
    options: { passive: true }
  ) => void;
  removeEventListener: (
    type: PageScrollActivationEvent["type"],
    listener: (event: PageScrollActivationEvent) => void
  ) => void;
};

type DeferredPageScrollActivationOptions = {
  activate: () => Promise<void | (() => void)>;
  canActivate: () => boolean;
  target: PageScrollActivationTarget;
};

export function installDeferredPageScrollActivation({
  activate,
  canActivate,
  target
}: DeferredPageScrollActivationOptions) {
  let disposed = false;
  let engineCleanup: (() => void) | undefined;
  let requested = false;

  const removeActivationListeners = () => {
    target.removeEventListener("pointermove", onIntent);
    target.removeEventListener("wheel", onIntent);
  };
  const onIntent = (event: PageScrollActivationEvent) => {
    if (
      disposed ||
      requested ||
      (event.type === "pointermove" && event.pointerType !== "mouse") ||
      !canActivate()
    ) {
      return;
    }

    requested = true;
    removeActivationListeners();
    void activate()
      .then((cleanup) => {
        if (!cleanup) return;
        if (disposed) cleanup();
        else engineCleanup = cleanup;
      })
      .catch(() => undefined);
  };

  target.addEventListener("pointermove", onIntent, { passive: true });
  target.addEventListener("wheel", onIntent, { passive: true });

  return () => {
    if (disposed) return;
    disposed = true;
    removeActivationListeners();
    engineCleanup?.();
  };
}
