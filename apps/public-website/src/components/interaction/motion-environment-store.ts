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
  listen: (notify: () => void) => () => void;
}) {
  const listeners = new Set<() => void>();
  let snapshot = serverMotionEnvironment;
  let detach: (() => void) | undefined;
  const update = () => {
    const next = adapter.read();
    if (
      (Object.keys(next) as Array<keyof MotionEnvironmentSnapshot>).every(
        (key) => next[key] === snapshot[key]
      )
    )
      return;
    snapshot = next;
    for (const listener of listeners) listener();
  };
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => serverMotionEnvironment,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        snapshot = adapter.read();
        detach = adapter.listen(update);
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
