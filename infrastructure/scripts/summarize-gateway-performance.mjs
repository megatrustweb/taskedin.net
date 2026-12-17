import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const sites = new Set(["public", "admin", "default"]);

function parseTime(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error("Expected an ISO time with a timezone.");
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new Error("Invalid time boundary.");
  return time;
}

function durationMs(value, retries = false) {
  if (typeof value !== "string") return null;
  const attempts = retries ? value.split(/\s*[, :]\s*/).filter(Boolean) : [value];
  if (attempts.length === 0 || attempts.length > 32) return null;
  if (attempts.some((part) => !/^\d+(?:\.\d+)?$/.test(part))) return null;
  const ms = attempts.reduce((total, part) => total + Number(part) * 1000, 0);
  return Number.isFinite(ms) ? ms : null;
}

function distribution(rows, field, retries = false) {
  const values = rows.map((row) => durationMs(row[field], retries)).filter((v) => v !== null);
  values.sort((a, b) => a - b);
  const percentile = (fraction) =>
    values.length ? values[Math.ceil(values.length * fraction) - 1] : null;
  return {
    samples: values.length,
    missing: rows.length - values.length,
    mean: values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null,
    median: values.length
      ? (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2
      : null,
    p75: percentile(0.75),
    p95: percentile(0.95),
    max: values.at(-1) ?? null
  };
}

function cohort(rows) {
  let slowest = null;
  for (const row of rows) {
    const ms = durationMs(row.request_seconds);
    if (ms === null || (slowest && ms <= slowest.requestMs)) continue;
    slowest = {
      time: row.time,
      site: row.site,
      path: row.path,
      status: row.status,
      request_id: row.request_id,
      requestMs: ms,
      upstreamHeaderMs: durationMs(row.upstream_header_seconds, true),
      upstreamResponseMs: durationMs(row.upstream_response_seconds, true)
    };
  }
  return {
    requests: rows.length,
    requestMs: distribution(rows, "request_seconds"),
    upstreamConnectMs: distribution(rows, "upstream_connect_seconds", true),
    upstreamHeaderMs: distribution(rows, "upstream_header_seconds", true),
    upstreamResponseMs: distribution(rows, "upstream_response_seconds", true),
    slowest
  };
}

export function summarizeGatewayPerformance(rows, options = {}) {
  const site = options.site ?? "public";
  if (site !== "all" && !sites.has(site)) throw new Error("Invalid site filter.");
  const since = parseTime(options.since);
  const until = parseTime(options.until);
  if (since !== null && until !== null && since > until) throw new Error("Invalid time range.");
  if (options.path !== undefined && !/^\/[^?#\r\n]*$/.test(options.path)) {
    throw new Error("Invalid path filter.");
  }
  const selected = [];
  let invalidRows = 0;
  for (const row of rows) {
    let time = null;
    try {
      time = parseTime(row?.time);
    } catch {
      // Invalid or older log formats cannot establish measured durations.
    }
    if (
      !row ||
      row.version !== 1 ||
      time === null ||
      !sites.has(row.site) ||
      !/^[a-f0-9]{32}$/.test(row.request_id ?? "") ||
      typeof row.path !== "string" ||
      !/^\/[^?#\r\n]*$/.test(row.path) ||
      !/^\d{3}$/.test(row.status ?? "")
    ) {
      invalidRows += 1;
      continue;
    }
    if (site !== "all" && row.site !== site) continue;
    if (since !== null && time < since) continue;
    if (until !== null && time > until) continue;
    if (options.path !== undefined && row.path !== options.path) continue;
    selected.push(row);
  }
  const statuses = {};
  for (const row of selected) statuses[row.status] = (statuses[row.status] ?? 0) + 1;
  const documents = selected.filter(
    (row) =>
      row.method === "GET" &&
      row.status === "200" &&
      row.response_type === "document" &&
      row.rsc === "0" &&
      row.prefetch === "0"
  );
  return {
    version: 1,
    units: "milliseconds",
    filters: {
      site,
      since: options.since ?? null,
      until: options.until ?? null,
      path: options.path ?? null
    },
    population:
      "Logged requests, including diagnostics and bots; not visits or browser paint times.",
    invalidRows,
    ...cohort(selected),
    statuses,
    prefetchRequests: selected.filter((row) => row.prefetch === "1").length,
    rscRequests: selected.filter((row) => row.rsc === "1").length,
    documents: cohort(documents)
  };
}

async function main(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, "");
    if (!["site", "since", "until", "path"].includes(key) || args[index + 1] === undefined) {
      throw new Error("Expected --site, --since, --until or --path followed by a value.");
    }
    options[key] = args[index + 1];
  }
  const rows = [];
  let bytes = 0;
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    bytes += Buffer.byteLength(line);
    if (bytes > 64 * 1024 * 1024 || rows.length >= 200_000 || line.length > 32_768) {
      throw new Error("Input limit exceeded; narrow the log window.");
    }
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      rows.push(null);
    }
  }
  process.stdout.write(`${JSON.stringify(summarizeGatewayPerformance(rows, options), null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(() => {
    process.stderr.write("Gateway performance summary failed; check filters and input bounds.\n");
    process.exitCode = 1;
  });
}
