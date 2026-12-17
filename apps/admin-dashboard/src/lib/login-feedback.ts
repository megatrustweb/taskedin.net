const MAX_LOGIN_ATTEMPTS_REMAINING = 100;
const MAX_LOGIN_RETRY_SECONDS = 86_400;

function readProperty(value: unknown, property: string): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  if (property in value) return Reflect.get(value, property);
  const body = "body" in value ? Reflect.get(value, "body") : undefined;
  return typeof body === "object" && body !== null && property in body
    ? Reflect.get(body, property)
    : undefined;
}

function readBoundedInteger(value: unknown, minimum: number, maximum: number): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= minimum &&
    value <= maximum
    ? value
    : null;
}

export function readLoginAttemptsRemaining(error: unknown): number | null {
  return readBoundedInteger(
    readProperty(error, "attemptsRemaining"),
    0,
    MAX_LOGIN_ATTEMPTS_REMAINING
  );
}

export function readLoginRetryAfterSeconds(error: unknown): number | null {
  return readBoundedInteger(readProperty(error, "retryAfterSeconds"), 1, MAX_LOGIN_RETRY_SECONDS);
}
