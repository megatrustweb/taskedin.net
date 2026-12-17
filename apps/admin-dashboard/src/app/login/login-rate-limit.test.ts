import { describe, expect, it } from "vitest";

import { loginRetryDeadline, loginRetrySecondsRemaining } from "./login-rate-limit";
import { readLoginAttemptsRemaining, readLoginRetryAfterSeconds } from "../../lib/login-feedback";

describe("login rate-limit feedback", () => {
  it("reads only bounded integer feedback from an API error", () => {
    expect(readLoginAttemptsRemaining({ attemptsRemaining: 3 })).toBe(3);
    expect(readLoginAttemptsRemaining({ attemptsRemaining: -1 })).toBeNull();
    expect(readLoginAttemptsRemaining({ attemptsRemaining: 3.5 })).toBeNull();
    expect(readLoginRetryAfterSeconds({ retryAfterSeconds: 61 })).toBe(61);
    expect(readLoginRetryAfterSeconds({ retryAfterSeconds: 86_401 })).toBeNull();
  });

  it("uses an absolute deadline so delayed timers never extend the cooldown", () => {
    const deadline = loginRetryDeadline(10_000, 61);

    expect(deadline).toBe(71_000);
    expect(loginRetrySecondsRemaining(deadline, 10_001)).toBe(61);
    expect(loginRetrySecondsRemaining(deadline, 11_000)).toBe(60);
    expect(loginRetrySecondsRemaining(deadline, 71_001)).toBe(0);
  });
});
