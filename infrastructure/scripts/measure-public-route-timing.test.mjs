import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

import {
  PUBLIC_ROUTE_TIMING_TARGETS,
  formatPublicRouteTimingSample,
  measurePublicRouteSample,
  measurePublicRouteTiming
} from "./measure-public-route-timing.mjs";

async function startFixtureServer(handler) {
  const server = createServer(handler);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  };
}

test("measures headers, total time, encoded bytes, status, and protocol without retaining content or query", async () => {
  const body = "private response content";
  const fixture = await startFixtureServer((_request, response) => {
    response.writeHead(201, { "content-type": "text/plain" });
    response.write(body.slice(0, 7));
    setTimeout(() => response.end(body.slice(7)), 10);
  });

  try {
    const sample = await measurePublicRouteSample(
      new URL("/onboarding?access_token=do-not-print", fixture.baseUrl),
      { label: "Onboarding", run: 1 }
    );

    assert.equal(sample.label, "Onboarding");
    assert.equal(sample.path, "/onboarding");
    assert.equal(sample.serverCacheState, "uncontrolled");
    assert.equal(sample.browserCacheState, "uncontrolled");
    assert.equal("runType" in sample, false);
    assert.equal(sample.status, 201);
    assert.equal(sample.protocol, "HTTP/1.1");
    assert.equal(sample.encodedBodyBytes, Buffer.byteLength(body));
    assert.ok(sample.timeToHeadersMs >= 0);
    assert.ok(sample.totalMs >= sample.timeToHeadersMs);
    assert.equal("body" in sample, false);
    assert.doesNotMatch(JSON.stringify(sample), /access_token|do-not-print|private response/);
    assert.doesNotMatch(
      formatPublicRouteTimingSample(sample),
      /access_token|do-not-print|private response/
    );
  } finally {
    await fixture.close();
  }
});

test("records sample order without inventing cold or warm cache states", async () => {
  const requestedPaths = [];
  const fixture = await startFixtureServer((request, response) => {
    requestedPaths.push(request.url);
    response.end("ok");
  });

  try {
    const samples = await measurePublicRouteTiming({ baseUrl: fixture.baseUrl });

    assert.equal(samples.length, PUBLIC_ROUTE_TIMING_TARGETS.length * 3);
    assert.deepEqual(
      samples.map(({ label, path, run, serverCacheState, browserCacheState }) => ({
        label,
        path,
        run,
        serverCacheState,
        browserCacheState
      })),
      PUBLIC_ROUTE_TIMING_TARGETS.flatMap(({ label, path }) =>
        [1, 2, 3].map((run) => ({
          label,
          path,
          run,
          serverCacheState: "uncontrolled",
          browserCacheState: "uncontrolled"
        }))
      )
    );
    assert.deepEqual(
      requestedPaths,
      PUBLIC_ROUTE_TIMING_TARGETS.flatMap(({ path }) => [path, path, path])
    );
  } finally {
    await fixture.close();
  }
});

test("measures first body and Hero independently of headers and carries declared cache provenance", async () => {
  const sha = "a".repeat(40);
  const fixture = await startFixtureServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html", "x-taskedin-release-sha": sha });
    response.flushHeaders();
    setTimeout(() => response.write("<header>shell</header>"), 20);
    setTimeout(() => response.end('<main class="home-hero">ready</main>'), 60);
  });
  try {
    const [sample] = await measurePublicRouteTiming({
      baseUrl: fixture.baseUrl,
      routes: [{ label: "Home", path: "/" }],
      samplesPerRoute: 1,
      serverCacheState: "post-deploy-warmed",
      browserCacheState: "cold",
      expectedReleaseSha: sha,
      warmupRunId: "warm-1",
      warmupOutcome: "warmed"
    });
    assert.equal(sample.serverCacheState, "post-deploy-warmed");
    assert.equal(sample.browserCacheState, "cold");
    assert.equal(sample.expectedReleaseSha, sha);
    assert.equal(sample.observedReleaseSha, sha);
    assert.equal(sample.warmupRunId, "warm-1");
    assert.equal(sample.warmupOutcome, "warmed");
    assert.ok(sample.firstBodyByteMs >= sample.timeToHeadersMs);
    assert.ok(sample.heroMarkerMs > sample.firstBodyByteMs);
    assert.equal(sample.contentEncoding, "identity");
  } finally {
    await fixture.close();
  }
});

test("detects a Hero split across gzip chunks without retaining document content", async () => {
  const { gzipSync } = await import("node:zlib");
  const body = gzipSync('<main class="home-hero">private body</main>');
  const fixture = await startFixtureServer((_request, response) => {
    response.writeHead(200, { "content-encoding": "gzip" });
    response.write(body.subarray(0, 12));
    setTimeout(() => response.end(body.subarray(12)), 10);
  });
  try {
    const sample = await measurePublicRouteSample(new URL("/", fixture.baseUrl), {
      label: "Home",
      run: 1
    });
    assert.equal(sample.encodedBodyBytes, body.length);
    assert.ok(sample.heroMarkerMs !== null);
    assert.equal(sample.contentEncoding, "gzip");
    assert.doesNotMatch(JSON.stringify(sample), /private body/);
  } finally {
    await fixture.close();
  }
});

test("bounds stalled requests and rejects unknown cache classifications", async () => {
  const fixture = await startFixtureServer((_request, response) => {
    response.writeHead(200);
    response.flushHeaders();
    setTimeout(() => response.end(), 200);
  });
  try {
    await assert.rejects(
      measurePublicRouteSample(new URL("/", fixture.baseUrl), {
        label: "Home",
        run: 1,
        timeoutMs: 30
      }),
      /timed out/
    );
    await assert.rejects(
      measurePublicRouteTiming({ baseUrl: fixture.baseUrl, serverCacheState: "invented" }),
      /cache state/
    );
  } finally {
    await fixture.close();
  }
});
