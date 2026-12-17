// Keep the static markup if a decorative chunk cannot be fetched. Rely on
// the owning effect's cleanup when motion stops or a section leaves view.
export function deferCanvas<T>(
  load: () => Promise<T>,
  mount: (runtime: T) => (() => void) | undefined
) {
  let disposed = false;
  let cleanup: (() => void) | undefined;
  function start() {
    void load().then(
      (runtime) => {
        if (!disposed) cleanup = mount(runtime);
      },
      () => {
        if (!disposed) window.addEventListener("online", start, { once: true });
      }
    );
  }
  start();
  return () => {
    disposed = true;
    window.removeEventListener("online", start);
    cleanup?.();
  };
}
