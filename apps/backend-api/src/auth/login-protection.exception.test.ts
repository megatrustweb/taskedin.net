import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  AuthInvalidCredentialsException,
  AuthLoginProtectionUnavailableException,
  AuthLoginRateLimitException
} from "./login-protection.exception.js";

describe("login protection exceptions", () => {
  it("publishes a generic 401 with only the remaining-attempt count", () => {
    const exception = new AuthInvalidCredentialsException(3);

    expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(exception.getResponse()).toEqual({
      attemptsRemaining: 3,
      code: "AUTH_INVALID_CREDENTIALS",
      message: "Invalid credentials."
    });
  });

  it("publishes one bounded generic 429 contract", () => {
    const exception = new AuthLoginRateLimitException(60_001);

    expect(exception.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(exception.getResponse()).toEqual({
      code: "AUTH_LOGIN_RATE_LIMITED",
      message: "Too many sign-in attempts.",
      retryAfterSeconds: 61
    });
  });

  it("publishes a generic fail-closed 503 contract", () => {
    const exception = new AuthLoginProtectionUnavailableException();

    expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(exception.getResponse()).toEqual({
      code: "AUTH_LOGIN_PROTECTION_UNAVAILABLE",
      message: "Sign-in is temporarily unavailable. Try again shortly."
    });
  });
});
