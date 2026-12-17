import assert from "node:assert/strict";
import test from "node:test";
import { summarizeGatewayPerformance } from "./summarize-gateway-performance.mjs";

function row(id, seconds, extra = {}) {
  return {
    version: 1,
    time: "2026-10-22T08:25:00+03:00",
    request_id: id.toString(16).padStart(32, "0"),
    site: "public",
    method: "GET",
    path: "/",
    status: "200",
    bytes: "1000",
    request_seconds: seconds,
    upstream_connect_seconds: "0.001",
    upstream_header_seconds: "0.100",
    upstream_response_seconds: "0.200",
    upstream_status: "200",
    response_type: "document",
    rsc: "0",
    prefetch: "0",
    ...extra
  };
}

test("separates documents, prefetch, failures and hosts and reports measured units", () => {
  const result = summarizeGatewayPerformance(
    [
      row(1, "0.500"),
      row(2, "1.500"),
      row(3, "9.000", { prefetch: "1", rsc: "1", response_type: "rsc" }),
      row(4, "2.000", { status: "499" }),
      row(5, "7.000", { site: "admin" })
    ],
    { site: "public" }
  );
  assert.equal(result.requests, 4);
  assert.equal(result.documents.requests, 2);
  assert.equal(result.documents.requestMs.mean, 1000);
  assert.equal(result.documents.requestMs.max, 1500);
  assert.equal(result.documents.requestMs.p75, 1500);
  assert.equal(result.documents.slowest.request_id, row(2, "1.500").request_id);
  assert.equal(result.prefetchRequests, 1);
  assert.equal(result.statuses[499], 1);
});

test("missing durations remain unavailable and upstream retries are summed separately", () => {
  const result = summarizeGatewayPerformance([
    row(1, "0.300", { upstream_response_seconds: "0.050, 0.150", upstream_status: "502, 200" }),
    row(2, "-", { upstream_response_seconds: "-" })
  ]);
  assert.equal(result.documents.requestMs.samples, 1);
  assert.equal(result.documents.requestMs.missing, 1);
  assert.equal(result.documents.upstreamResponseMs.mean, 200);
  assert.equal(result.documents.upstreamResponseMs.missing, 1);
  assert.equal(summarizeGatewayPerformance([]).documents.requestMs.mean, null);
  assert.equal(summarizeGatewayPerformance([]).documents.slowest, null);
});

test("time boundaries are explicit and invalid versions and timestamps cannot contaminate metrics", () => {
  const result = summarizeGatewayPerformance(
    [row(1, "2.0"), row(2, "4.0", { time: "invalid" }), row(3, "8.0", { version: 2 })],
    { since: "2026-10-22T05:25:00Z", until: "2026-10-22T05:25:00Z" }
  );
  assert.equal(result.requests, 1);
  assert.equal(result.invalidRows, 2);
  assert.equal(result.documents.requestMs.mean, 2000);
  assert.throws(() => summarizeGatewayPerformance([], { since: "not-a-date" }), /time/);
});
