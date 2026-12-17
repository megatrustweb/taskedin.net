export const serverCacheStates = Object.freeze([
  "cold-process",
  "post-deploy-warmed",
  "post-invalidation-cold",
  "post-invalidation-warmed",
  "previously-unseen-path",
  "steady-warm",
  "uncontrolled"
]);

export function publicTimingContext(options = {}) {
  const serverCacheState = options.serverCacheState ?? "uncontrolled";
  const browserCacheState = options.browserCacheState ?? "uncontrolled";
  const warmupOutcome = options.warmupOutcome ?? "uncontrolled";
  if (
    !serverCacheStates.includes(serverCacheState) ||
    !["cold", "warm", "uncontrolled"].includes(browserCacheState)
  ) {
    throw new Error("Unknown public performance cache state.");
  }
  if (!["warmed", "degraded", "not-run", "uncontrolled"].includes(warmupOutcome)) {
    throw new Error("Unknown warm-up outcome.");
  }
  const expectedReleaseSha = options.expectedReleaseSha ?? null;
  if (expectedReleaseSha !== null && !/^[a-f0-9]{40}$/.test(expectedReleaseSha)) {
    throw new Error("Expected release SHA must be a full lowercase commit hash.");
  }
  const warmupRunId = options.warmupRunId ?? null;
  if (
    warmupRunId !== null &&
    (typeof warmupRunId !== "string" || !/^[a-zA-Z0-9._:-]{1,100}$/.test(warmupRunId))
  ) {
    throw new Error("Invalid warm-up run identity.");
  }
  return { serverCacheState, browserCacheState, expectedReleaseSha, warmupRunId, warmupOutcome };
}
