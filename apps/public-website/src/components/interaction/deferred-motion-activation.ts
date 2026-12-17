export function createDeferredMotionActivation<Module>(options: {
  load: () => Promise<Module>;
  mount: (module: Module) => () => void;
  unavailable: () => void;
}) {
  let started = false,
    disposed = false;
  let cleanup: (() => void) | undefined;
  return {
    activate() {
      if (started || disposed) return;
      started = true;
      void options
        .load()
        .then((module) => {
          if (!disposed) cleanup = options.mount(module);
        })
        .catch(() => {
          if (!disposed) options.unavailable();
        });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cleanup?.();
      cleanup = undefined;
    }
  };
}
