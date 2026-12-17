import {
  isCanonicalPublicContentPath,
  publicWarmupManifestSchema,
  type PublicWarmupManifest,
  type PublicWarmupResult
} from "@taskedin/shared-types-validation";
import { withPublicWarmupSlot } from "./public-warmup-limiter";

export type PublicWarmupFetch = (
  input: string,
  init: RequestInit & { signal: AbortSignal }
) => Promise<Response>;
class WarmupFailure extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
function originUrl(input: string) {
  const url = new URL(input);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid public warmup origin.");
  return url.origin;
}
async function consume(response: Response, limit: number, collect = false) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new WarmupFailure("BODY_LIMIT");
      }
      if (collect) text += decoder.decode(value, { stream: true });
    }
    return collect ? text + decoder.decode() : "";
  } finally {
    reader.releaseLock();
  }
}
const requestInit = (signal: AbortSignal): RequestInit & { signal: AbortSignal } => ({
  method: "GET",
  credentials: "omit",
  redirect: "manual",
  cache: "no-store",
  headers: { accept: "text/html" },
  signal
});

export async function fetchPublicWarmupManifest(
  apiBaseUrl: string,
  fetch: PublicWarmupFetch = globalThis.fetch
): Promise<PublicWarmupManifest> {
  const signal = AbortSignal.timeout(15_000);
  try {
    const response = await fetch(apiBaseUrl + "/internal/public-warmup-manifest", {
      ...requestInit(signal),
      headers: { accept: "application/json" }
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("Manifest unavailable");
    }
    return publicWarmupManifestSchema.parse(JSON.parse(await consume(response, 65_536, true)));
  } catch {
    throw new Error("Invalid public warmup manifest");
  }
}

export async function warmPublicContent({
  origin,
  paths,
  fetch = globalThis.fetch,
  requestTimeoutMs = 15_000,
  deadlineMs = 90_000,
  maxBodyBytes = 2 * 1024 * 1024
}: {
  origin: string;
  paths: readonly string[];
  fetch?: PublicWarmupFetch;
  requestTimeoutMs?: number;
  deadlineMs?: number;
  maxBodyBytes?: number;
}): Promise<PublicWarmupResult> {
  const base = originUrl(origin);
  if (
    paths.length > 12 ||
    paths.some((path) => !isCanonicalPublicContentPath(path)) ||
    new Set(paths).size !== paths.length
  )
    throw new Error("Invalid canonical public warmup paths.");
  if (
    !Number.isInteger(requestTimeoutMs) ||
    requestTimeoutMs < 1 ||
    requestTimeoutMs > 15_000 ||
    !Number.isInteger(deadlineMs) ||
    deadlineMs < 1 ||
    deadlineMs > 90_000 ||
    !Number.isInteger(maxBodyBytes) ||
    maxBodyBytes < 1 ||
    maxBodyBytes > 2 * 1024 * 1024
  ) {
    throw new Error("Invalid public warmup limits.");
  }
  if (!paths.length)
    return { status: "degraded", succeeded: 0, failed: [], errorCode: "EMPTY_PATHS" };
  const deadline = performance.now() + deadlineMs;
  const failed: PublicWarmupResult["failed"] = [];
  let next = 0,
    succeeded = 0;
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++]!;
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        failed.push({ path, code: "DEADLINE" });
        continue;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(requestTimeoutMs, remaining));
      try {
        await withPublicWarmupSlot(controller.signal, async () => {
          let target = new URL(path, base);
          for (let hop = 0; hop < 5; hop++) {
            controller.signal.throwIfAborted();
            const response = await fetch(target.href, requestInit(controller.signal));
            if (response.status === 200) {
              await consume(response, maxBodyBytes);
              return;
            }
            await response.body?.cancel();
            if ([301, 302, 303, 307, 308].includes(response.status)) {
              const location = response.headers.get("location");
              const redirected = location ? new URL(location, target) : null;
              let pathname = "";
              try {
                pathname = decodeURI(redirected?.pathname ?? "");
              } catch {
                /* Invalid encoding fails closed. */
              }
              if (
                !redirected ||
                redirected.origin !== base ||
                redirected.username ||
                redirected.password ||
                redirected.search ||
                redirected.hash ||
                !isCanonicalPublicContentPath(pathname)
              ) {
                throw new WarmupFailure("UNSAFE_REDIRECT");
              }
              target = redirected;
              continue;
            }
            throw new WarmupFailure("HTTP_" + response.status);
          }
          throw new WarmupFailure("REDIRECT_LIMIT");
        });
        succeeded++;
      } catch (error) {
        const code = controller.signal.aborted
          ? performance.now() >= deadline
            ? "DEADLINE"
            : "TIMEOUT"
          : error instanceof WarmupFailure
            ? error.code
            : "NETWORK";
        failed.push({ path, code });
      } finally {
        clearTimeout(timer);
      }
    }
  };
  await Promise.all([worker(), worker()]);
  return { status: failed.length ? "degraded" : "warmed", succeeded, failed };
}
