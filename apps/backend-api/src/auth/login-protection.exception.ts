import { HttpException, HttpStatus } from "@nestjs/common";

const MAX_PUBLIC_RETRY_SECONDS = 86_400;
const MAX_PUBLIC_ATTEMPTS_REMAINING = 100;

export class AuthInvalidCredentialsException extends HttpException {
  constructor(attemptsRemaining: number) {
    const boundedAttemptsRemaining = Number.isSafeInteger(attemptsRemaining)
      ? Math.min(MAX_PUBLIC_ATTEMPTS_REMAINING, Math.max(0, attemptsRemaining))
      : 0;
    super(
      {
        attemptsRemaining: boundedAttemptsRemaining,
        code: "AUTH_INVALID_CREDENTIALS",
        message: "Invalid credentials."
      },
      HttpStatus.UNAUTHORIZED
    );
  }
}

export class AuthLoginRateLimitException extends HttpException {
  constructor(retryAfterMs: number) {
    const retryAfterSeconds = Math.min(
      MAX_PUBLIC_RETRY_SECONDS,
      Math.max(1, Math.ceil(retryAfterMs / 1000))
    );
    super(
      {
        code: "AUTH_LOGIN_RATE_LIMITED",
        message: "Too many sign-in attempts.",
        retryAfterSeconds
      },
      HttpStatus.TOO_MANY_REQUESTS
    );
  }
}

export class AuthLoginProtectionUnavailableException extends HttpException {
  constructor() {
    super(
      {
        code: "AUTH_LOGIN_PROTECTION_UNAVAILABLE",
        message: "Sign-in is temporarily unavailable. Try again shortly."
      },
      HttpStatus.SERVICE_UNAVAILABLE
    );
  }
}
