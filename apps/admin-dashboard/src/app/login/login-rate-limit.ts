export function loginRetryDeadline(nowMs: number, retryAfterSeconds: number): number {
  return nowMs + retryAfterSeconds * 1000;
}

export function loginRetrySecondsRemaining(deadlineMs: number | null, nowMs: number): number {
  if (deadlineMs === null) return 0;
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}
