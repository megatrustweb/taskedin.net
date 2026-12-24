import { afterEach, describe, expect, it, vi } from "vitest";
import { startSliderCountdown } from "./use-slider-playback.client";

describe("slider deadlines", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resumes the unelapsed time through repeated hover and press pauses", () => {
    vi.useFakeTimers();
    const advance = vi.fn();
    let suspend = startSliderCountdown(3501, advance);
    vi.advanceTimersByTime(2000);
    const first = suspend();
    expect(first).toBe(1501);
    vi.advanceTimersByTime(9000);
    suspend = startSliderCountdown(first!, advance);
    vi.advanceTimersByTime(501);
    const second = suspend();
    expect(second).toBe(1000);
    vi.advanceTimersByTime(7000);
    suspend = startSliderCountdown(second!, advance);
    vi.advanceTimersByTime(999);
    expect(advance).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(advance).toHaveBeenCalledOnce();
    expect(suspend()).toBeUndefined();
    vi.advanceTimersByTime(8000);
    expect(advance).toHaveBeenCalledOnce();
  });
});
