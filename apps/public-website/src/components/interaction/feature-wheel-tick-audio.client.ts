"use client";

export const FEATURE_WHEEL_TICK_INTERVAL_MS = 48;

type AudioWindow = typeof window & {
  webkitAudioContext?: typeof AudioContext;
};

export type FeatureWheelTickPlayer = {
  arm: () => void;
  dispose: () => void;
  play: () => void;
};

export function createFeatureWheelTickPlayer(): FeatureWheelTickPlayer {
  let context: AudioContext | null = null;
  let disposed = false;
  let armed = false;
  let previouslyActivated = false;
  let pendingTick = false;
  let nextTickAt = 0;

  // Wheel is not an HTML activation-triggering event, so arm on the earliest
  // standards-defined interactions anywhere on the page before the feature wheel is reached.
  const activationEvents = [
    "keydown",
    "mousedown",
    "pointerdown",
    "pointerup",
    "touchend"
  ] as const;

  const audioContextConstructor = () => {
    const audioWindow = window as AudioWindow;
    return window.AudioContext ?? audioWindow.webkitAudioContext;
  };

  const ensureContext = () => {
    if (disposed || context?.state === "closed") return null;
    if (context) return context;
    const AudioContextConstructor = audioContextConstructor();
    if (!AudioContextConstructor) return null;
    context = new AudioContextConstructor();
    return context;
  };

  const emit = (activeContext: AudioContext) => {
    if (activeContext.state === "closed") return;
    const start = Math.max(activeContext.currentTime, nextTickAt);
    nextTickAt = start + FEATURE_WHEEL_TICK_INTERVAL_MS / 1_000;
    const oscillator = activeContext.createOscillator();
    const filter = activeContext.createBiquadFilter();
    const gain = activeContext.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(920, start);
    oscillator.frequency.exponentialRampToValueAtTime(540, start + 0.036);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2_600, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.028, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(activeContext.destination);
    oscillator.addEventListener(
      "ended",
      () => {
        oscillator.disconnect();
        filter.disconnect();
        gain.disconnect();
      },
      { once: true }
    );
    oscillator.start(start);
    oscillator.stop(start + 0.05);
  };

  const removeActivationListeners = () => {
    if (!armed) return;
    armed = false;
    for (const eventName of activationEvents) {
      document.removeEventListener(eventName, unlockFromActivation, true);
    }
  };

  const resume = (activeContext: AudioContext) => {
    if (activeContext.state === "running") {
      removeActivationListeners();
      if (pendingTick) {
        pendingTick = false;
        emit(activeContext);
      }
      return Promise.resolve();
    }
    if (activeContext.state === "closed") return Promise.resolve();
    return activeContext
      .resume()
      .then(() => {
        if (disposed || context !== activeContext || activeContext.state !== "running") return;
        removeActivationListeners();
        if (pendingTick) {
          pendingTick = false;
          emit(activeContext);
        }
      })
      .catch(() => undefined);
  };

  function unlockFromActivation() {
    previouslyActivated = true;
    if (!pendingTick && window.navigator?.userActivation) return;
    const activeContext = ensureContext();
    if (activeContext) void resume(activeContext);
  }

  const arm = () => {
    if (armed || disposed || context?.state === "running") return;
    previouslyActivated ||= window.navigator?.userActivation?.hasBeenActive === true;
    armed = true;
    for (const eventName of activationEvents) {
      document.addEventListener(eventName, unlockFromActivation, true);
    }
  };

  return {
    arm,
    dispose() {
      disposed = true;
      pendingTick = false;
      removeActivationListeners();
      const activeContext = context;
      context = null;
      if (activeContext && activeContext.state !== "closed") {
        void activeContext.close().catch(() => undefined);
      }
    },
    play() {
      // Wheel events alone cannot unlock sound. Avoid starting the device during a scroll.
      if (!context && !previouslyActivated && window.navigator?.userActivation) {
        pendingTick = true;
        arm();
        return;
      }
      const activeContext = ensureContext();
      if (!activeContext) return;
      if (activeContext.state !== "running") {
        pendingTick = true;
        arm();
        void resume(activeContext);
        return;
      }
      emit(activeContext);
    }
  };
}
