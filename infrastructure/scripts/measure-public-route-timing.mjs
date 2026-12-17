import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { performance } from "node:perf_hooks";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createBrotliDecompress, createGunzip } from "node:zlib";
import { publicTimingContext } from "./public-route-timing-context.mjs";

export const PUBLIC_ROUTE_TIMING_TARGETS = Object.freeze([
  Object.freeze({ label: "Home", path: "/" }),
  Object.freeze({ label: "Pricing", path: "/pricing" }),
  Object.freeze({ label: "Feature Detail", path: "/features/project-task-management" }),
  Object.freeze({ label: "Blog Post", path: "/blogs/local-validation-readiness" }),
  Object.freeze({ label: "Onboarding", path: "/onboarding" })
]);

const DEFAULT_BASE_URL = "http://localhost:3000";

function validateBaseUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Public performance timing requires an HTTP(S) base URL.");
  }
  return url;
}

export function resolvePublicPerformanceBaseUrl(environment = process.env) {
  return validateBaseUrl(environment.PUBLIC_PERFORMANCE_BASE_URL ?? DEFAULT_BASE_URL);
}

export function measurePublicRouteSample(urlValue, options) {
  const { label, run, timeoutMs = 15_000 } = options;
  const context = publicTimingContext(options);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 15_000) {
    throw new Error("Timing timeout must be between 1 and 15000ms.");
  }
  const url = urlValue instanceof URL ? urlValue : new URL(urlValue);
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;

  return new Promise((resolvePromise, reject) => {
    const startedAt = performance.now();
    let deadline;
    const fail = (error) => {
      clearTimeout(deadline);
      reject(error);
    };
    const pendingRequest = request(
      url,
      { headers: { accept: "text/html", "accept-encoding": "br, gzip" } },
      (response) => {
        const timeToHeadersMs = performance.now() - startedAt;
        let encodedBodyBytes = 0;
        let firstBodyByteMs = null;
        let heroMarkerMs = null;
        let scanTail = "";
        const contentEncoding = String(response.headers["content-encoding"] ?? "identity");
        const decoded =
          contentEncoding === "br"
            ? createBrotliDecompress()
            : contentEncoding === "gzip"
              ? createGunzip()
              : response;

        response.on("data", (chunk) => {
          firstBodyByteMs ??= performance.now() - startedAt;
          encodedBodyBytes += Buffer.byteLength(chunk);
        });
        decoded.on("data", (chunk) => {
          if (heroMarkerMs !== null) return;
          const text = scanTail + chunk.toString("utf8");
          if (/class="[^"]*\bhome-hero(?:\s|")/.test(text)) {
            heroMarkerMs = performance.now() - startedAt;
          }
          scanTail = text.slice(-512);
        });
        response.on("error", fail);
        response.on("aborted", () => fail(new Error("Public timing response aborted.")));
        decoded.on("error", fail);
        decoded.on("end", () => {
          clearTimeout(deadline);
          resolvePromise({
            ...context,
            contentEncoding,
            encodedBodyBytes,
            firstBodyByteMs,
            heroMarkerMs,
            label,
            path: url.pathname,
            protocol: `HTTP/${response.httpVersion}`,
            run,
            observedReleaseSha: /^[a-f0-9]{40}$/.test(
              response.headers["x-taskedin-release-sha"] ?? ""
            )
              ? response.headers["x-taskedin-release-sha"]
              : null,
            status: response.statusCode ?? 0,
            timeToHeadersMs,
            totalMs: performance.now() - startedAt
          });
        });
        if (decoded !== response) response.pipe(decoded);
      }
    );
    deadline = setTimeout(
      () => pendingRequest.destroy(new Error("Public timing request timed out.")),
      timeoutMs
    );
    pendingRequest.on("error", fail);
    pendingRequest.end();
  });
}

export async function measurePublicRouteTiming({
  baseUrl = resolvePublicPerformanceBaseUrl(),
  routes = PUBLIC_ROUTE_TIMING_TARGETS,
  samplesPerRoute = 3,
  ...options
} = {}) {
  const context = publicTimingContext(options);
  if (!Number.isInteger(samplesPerRoute) || samplesPerRoute < 1 || samplesPerRoute > 100) {
    throw new Error("Samples per route must be between 1 and 100.");
  }
  const origin = validateBaseUrl(baseUrl);
  const samples = [];

  for (const route of routes) {
    for (let run = 1; run <= samplesPerRoute; run += 1) {
      samples.push(
        await measurePublicRouteSample(new URL(route.path, origin), {
          ...options,
          ...context,
          label: route.label,
          run
        })
      );
    }
  }

  return samples;
}

export function formatPublicRouteTimingSample(sample) {
  return `${sample.label} server=${sample.serverCacheState} browser=${sample.browserCacheState} #${sample.run}: ${sample.path} ${sample.status} ${sample.protocol}, headers ${sample.timeToHeadersMs.toFixed(1)}ms, first body ${sample.firstBodyByteMs?.toFixed(1) ?? "missing"}ms, Hero marker ${sample.heroMarkerMs?.toFixed(1) ?? "missing"}ms, total ${sample.totalMs.toFixed(1)}ms, encoded body ${sample.encodedBodyBytes} bytes`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const samples = await measurePublicRouteTiming({
      serverCacheState: process.env.PUBLIC_PERFORMANCE_SERVER_CACHE_STATE,
      browserCacheState: process.env.PUBLIC_PERFORMANCE_BROWSER_CACHE_STATE,
      expectedReleaseSha: process.env.PUBLIC_PERFORMANCE_EXPECTED_RELEASE_SHA,
      warmupRunId: process.env.PUBLIC_PERFORMANCE_WARMUP_RUN_ID,
      warmupOutcome: process.env.PUBLIC_PERFORMANCE_WARMUP_OUTCOME
    });
    for (const sample of samples) console.log(formatPublicRouteTimingSample(sample));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
