export type MotionEnvironmentSnapshot = {
  documentVisible: boolean;
  pointer: "coarse" | "fine";
  prefersReducedMotion: boolean;
  profile: string;
  ready: boolean;
  width: number;
};

export const serverMotionEnvironment: MotionEnvironmentSnapshot = Object.freeze({
  documentVisible: false,
  pointer: "coarse",
  prefersReducedMotion: true,
  profile: "off",
  ready: false,
  width: 0
});

export function createMotionEnvironmentStore(adapter: {
  read: () => MotionEnvironmentSnapshot;
  listen: (notify: () => void, setVisible: (visible: boolean) => void) => () => void;
}) {
  const listeners = new Set<() => void>();
  let snapshot = serverMotionEnvironment;
  let detach: (() => void) | undefined;
  const publish = (next: MotionEnvironmentSnapshot) => {
    if (
      (Object.keys(next) as Array<keyof MotionEnvironmentSnapshot>).every(
        (key) => next[key] === snapshot[key]
      )
    )
      return;
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const update = () => publish(adapter.read());
  // An overlay changes overflow before notifying. Do not synchronously read
  // viewport dimensions while that change is waiting for layout.
  const setVisible = (documentVisible: boolean) => publish({ ...snapshot, documentVisible });
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => serverMotionEnvironment,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        snapshot = adapter.read();
        detach = adapter.listen(update, setVisible);
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          detach?.();
          detach = undefined;
          snapshot = serverMotionEnvironment;
        }
      };
    }
  };
}
