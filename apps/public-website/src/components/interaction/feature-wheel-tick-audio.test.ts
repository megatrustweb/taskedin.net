import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createFeatureWheelTickPlayer,
  FEATURE_WHEEL_TICK_INTERVAL_MS
} from "./feature-wheel-tick-audio.client";

type Listener = () => void;

class FakeDocument {
  private readonly listeners = new Map<string, Set<Listener>>();

  addEventListener(name: string, listener: Listener) {
    const listeners = this.listeners.get(name) ?? new Set<Listener>();
    listeners.add(listener);
    this.listeners.set(name, listeners);
  }

  dispatch(name: string) {
    for (const listener of this.listeners.get(name) ?? []) listener();
  }

  removeEventListener(name: string, listener: Listener) {
    this.listeners.get(name)?.delete(listener);
  }
}

function audioHarness({ stallFirstResume = false } = {}) {
  const document = new FakeDocument();
  const oscillatorStarts: number[] = [];
  let resumeAttempts = 0;
  let unlockAllowed = false;

  class FakeAudioContext {
    currentTime = 1;
    destination = {};
    state: AudioContextState = "suspended";

    close = vi.fn(async () => {
      this.state = "closed";
    });

    createBiquadFilter() {
      return {
        connect: vi.fn(),
        disconnect: vi.fn(),
        frequency: { setValueAtTime: vi.fn() },
        type: "lowpass"
      };
    }

    createGain() {
      return {
        connect: vi.fn(),
        disconnect: vi.fn(),
        gain: {
          exponentialRampToValueAtTime: vi.fn(),
          setValueAtTime: vi.fn()
        }
      };
    }

    createOscillator() {
      return {
        addEventListener: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
        frequency: {
          exponentialRampToValueAtTime: vi.fn(),
          setValueAtTime: vi.fn()
        },
        start: vi.fn((start: number) => oscillatorStarts.push(start)),
        stop: vi.fn(),
        type: "triangle"
      };
    }

    resume = vi.fn(() => {
      resumeAttempts += 1;
      if (stallFirstResume && resumeAttempts === 1) return new Promise<void>(() => undefined);
      if (unlockAllowed) this.state = "running";
      return Promise.resolve();
    });
  }

  vi.stubGlobal("document", document);
  vi.stubGlobal("window", {
    AudioContext: FakeAudioContext
  });

  return {
    allowUnlock() {
      unlockAllowed = true;
    },
    document,
    oscillatorStarts,
    resumeAttempts: () => resumeAttempts
  };
}

async function flushAudioPromises() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("feature wheel tick audio", () => {
  it("recognizes activation that happened before hydration", async () => {
    const harness = audioHarness();
    Object.assign(window, { navigator: { userActivation: { hasBeenActive: true } } });
    harness.allowUnlock();
    const player = createFeatureWheelTickPlayer();
    player.arm();
    player.play();
    await flushAudioPromises();
    expect(harness.oscillatorStarts).toEqual([1]);
    player.dispose();
  });

  it("waits for activation before opening the audio device on scroll", async () => {
    const harness = audioHarness();
    const userActivation = { hasBeenActive: false };
    Object.assign(window, { navigator: { userActivation } });
    const player = createFeatureWheelTickPlayer();
    player.arm();
    player.play();
    player.play();
    expect(harness.resumeAttempts()).toBe(0);
    userActivation.hasBeenActive = true;
    harness.allowUnlock();
    harness.document.dispatch("keydown");
    await flushAudioPromises();
    expect(harness.oscillatorStarts).toEqual([1]);
    player.dispose();
  });

  it("preserves the first requested tick until an allowed activation unlocks audio", async () => {
    const harness = audioHarness();
    const player = createFeatureWheelTickPlayer();

    player.arm();
    player.play();
    await flushAudioPromises();
    expect(harness.oscillatorStarts).toEqual([]);

    harness.allowUnlock();
    harness.document.dispatch("pointerdown");
    await flushAudioPromises();

    expect(harness.oscillatorStarts).toEqual([1]);
    player.dispose();
  });

  it("retries resume inside a valid activation when the wheel attempt remains pending", async () => {
    const harness = audioHarness({ stallFirstResume: true });
    const player = createFeatureWheelTickPlayer();

    player.arm();
    player.play();
    await flushAudioPromises();
    expect(harness.resumeAttempts()).toBe(1);

    harness.allowUnlock();
    harness.document.dispatch("pointerdown");
    await flushAudioPromises();

    expect(harness.resumeAttempts()).toBe(2);
    expect(harness.oscillatorStarts).toEqual([1]);
    player.dispose();
  });

  it("schedules one distinct tick for every accepted feature change", async () => {
    const harness = audioHarness();
    const player = createFeatureWheelTickPlayer();

    harness.allowUnlock();
    player.arm();
    harness.document.dispatch("keydown");
    await flushAudioPromises();

    player.play();
    player.play();
    player.play();

    expect(harness.oscillatorStarts).toEqual([
      1,
      1 + FEATURE_WHEEL_TICK_INTERVAL_MS / 1_000,
      1 + (FEATURE_WHEEL_TICK_INTERVAL_MS * 2) / 1_000
    ]);
    player.dispose();
  });
});
