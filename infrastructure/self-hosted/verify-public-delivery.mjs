import { connect } from "node:http2";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const BODY_LIMIT_BYTES = 8 * 1024 * 1024;
const CREDENTIAL_CANARY = "Basic taskedin-delivery-probe-not-a-secret";
const IMMUTABLE_CACHE = ["public", "max-age=31536000", "immutable"];
const OUTPUT_HEADERS = "cache-control content-security-policy content-type x-robots-tag".split(" ");

function requiredOrigin(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid origin`);
  }
  const loopback = new Set(["127.0.0.1", "::1", "localhost"]).has(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${name} must be an HTTPS origin without credentials, path, or query`);
  }
  return url;
}

function normalizeHeaders(rawHeaders) {
  return Object.fromEntries(
    Object.entries(rawHeaders)
      .filter(([name]) => !name.startsWith(":"))
      .map(([name, value]) => [
        name.toLowerCase(),
        Array.isArray(value) ? value.join(", ") : String(value ?? "")
      ])
  );
}

function requestOnce(url, method, timeoutMs) {
  return new Promise((resolveRequest, rejectRequest) => {
    const startedAt = performance.now();
    const session = connect(url.origin, { settings: { enablePush: false } });
    let settled = false;
    let responseHeaders;
    let status;
    const chunks = [];
    let bodyBytes = 0;
    let stream;

    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) session.destroy();
      else session.close();
      if (error) rejectRequest(error);
      else resolveRequest(value);
    };
    const timer = setTimeout(() => finish(new Error("delivery request timed out")), timeoutMs);

    session.once("error", () => {
      finish(
        new Error(responseHeaders ? "delivery request failed" : "HTTP/2 is required at the edge")
      );
    });
    session.once("connect", () => {
      const protocol = session.alpnProtocol;
      if (!new Set(["h2", "h2c"]).has(protocol)) {
        finish(new Error("HTTP/2 is required at the edge"));
        return;
      }
      stream = session.request({
        ":method": method,
        ":path": `${url.pathname}${url.search}`,
        authorization: CREDENTIAL_CANARY,
        "user-agent": "taskedin-read-only-delivery-probe/1"
      });
      stream.once("response", (headers) => {
        status = Number(headers[":status"]);
        responseHeaders = normalizeHeaders(headers);
      });
      stream.on("data", (chunk) => {
        bodyBytes += chunk.length;
        if (bodyBytes > BODY_LIMIT_BYTES) {
          finish(new Error("delivery response exceeded the safe body limit"));
          return;
        }
        chunks.push(chunk);
      });
      stream.once("error", () => {
        finish(
          new Error(responseHeaders ? "delivery request failed" : "HTTP/2 is required at the edge")
        );
      });
      stream.once("end", () => {
        if (!responseHeaders || !Number.isInteger(status)) {
          finish(new Error("HTTP/2 is required at the edge"));
          return;
        }
        const body = Buffer.concat(chunks).toString("utf8");
        const reflected = [...Object.values(responseHeaders), body].some((value) =>
          value.includes(CREDENTIAL_CANARY)
        );
        if (reflected) {
          finish(new Error("synthetic credential reflection detected"));
          return;
        }
        finish(null, {
          body,
          durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
          headers: responseHeaders,
          protocol,
          status,
          url
        });
      });
      stream.end();
    });
  });
}

async function request(url, method, timeoutMs) {
  const response = await requestOnce(url, method, timeoutMs);
  if (response.status < 300 || response.status >= 400) return response;
  const location = response.headers.location;
  if (!location) throw new Error("redirect response omitted a location");
  if (new URL(location, url).origin !== url.origin)
    throw new Error("cross-origin redirect rejected");
  throw new Error("unexpected delivery redirect rejected");
}

function cacheDirectives(value = "") {
  return new Set(
    value
      .toLowerCase()
      .split(",")
      .map((directive) => directive.trim())
      .filter(Boolean)
  );
}

function requireDirectives(value, expected, message) {
  const actual = cacheDirectives(value);
  if (actual.size !== expected.length || !expected.every((directive) => actual.has(directive))) {
    throw new Error(message);
  }
}

function frameAncestors(headers) {
  const directive = headers["content-security-policy"]
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith("frame-ancestors "));
  return directive?.split(/\s+/).slice(1) ?? [];
}

function requireStatus(response, label) {
  if (response.status !== 200) throw new Error(`${label} returned an unexpected status`);
}

function requireNoindex(response, label) {
  if (!response.headers["x-robots-tag"]?.toLowerCase().includes("noindex")) {
    throw new Error(`${label} noindex policy is missing`);
  }
}

function requireDocumentPolicy(response, label, expectedFrameAncestor, { preview = false } = {}) {
  requireStatus(response, label);
  requireDirectives(
    response.headers["cache-control"],
    ["no-store"],
    `${label} cache policy failed`
  );
  requireNoindex(response, label);
  if (response.headers["strict-transport-security"]?.toLowerCase() !== "max-age=86400") {
    throw new Error(`${label} HSTS policy failed`);
  }
  if (frameAncestors(response.headers).join(" ") !== expectedFrameAncestor) {
    throw new Error(`${label} framing policy failed`);
  }
  if (preview) {
    if (response.headers["x-frame-options"] || response.headers["cross-origin-opener-policy"]) {
      throw new Error(`${label} framing policy failed`);
    }
  } else if (
    response.headers["x-frame-options"]?.toUpperCase() !== "DENY" ||
    response.headers["cross-origin-opener-policy"]?.toLowerCase() !== "same-origin"
  ) {
    throw new Error(`${label} framing policy failed`);
  }
}

function discoverUrl(html, base, prefix, requireHash = false) {
  for (const match of html.matchAll(/(?:src|href|srcset)\s*=\s*(["'])(.*?)\1/giu)) {
    const candidates = match[2]
      .replaceAll("&amp;", "&")
      .split(",")
      .map((candidate) => candidate.trim().split(/\s+/)[0]);
    for (const candidate of candidates) {
      let url;
      try {
        url = new URL(candidate, base);
      } catch {
        continue;
      }
      if (
        url.origin === base.origin &&
        url.pathname.startsWith(prefix) &&
        (!requireHash || /[a-f0-9]{8,}/iu.test(url.pathname))
      ) {
        return url;
      }
    }
  }
  return null;
}

function safeHeaderValue(value) {
  return value.replace(/[\r\n]/gu, " ").replace(/\?[^\s;,'"]+/gu, "?<redacted>");
}

function writeObservation(label, response, writeLine) {
  const headers = OUTPUT_HEADERS.flatMap((name) => {
    if (!response.headers[name]) return [];
    const value =
      name === "content-security-policy" ? "present" : safeHeaderValue(response.headers[name]);
    return [`${name}=${value}`];
  });
  writeLine(
    `${label} ${response.url.origin}${response.url.pathname} ${response.protocol} ${response.status} ${response.durationMs}ms ${headers.join(" ")}`.trim()
  );
}

export async function verifyPublicDelivery({
  env = process.env,
  timeoutMs = 10_000,
  writeLine = (line) => process.stdout.write(`${line}\n`)
} = {}) {
  const publicOrigin = requiredOrigin(env, "PUBLIC_SITE_URL");
  const adminOrigin = requiredOrigin(env, "ADMIN_SITE_URL");

  const home = await request(new URL("/", publicOrigin), "GET", timeoutMs);
  requireDocumentPolicy(home, "Home", "'none'");
  writeObservation("home", home, writeLine);

  const assetUrl = discoverUrl(home.body, publicOrigin, "/_next/static/", true);
  if (!assetUrl) throw new Error("Home did not expose a hashed static asset");
  const asset = await request(assetUrl, "HEAD", timeoutMs);
  requireStatus(asset, "static asset");
  requireDirectives(
    asset.headers["cache-control"],
    IMMUTABLE_CACHE,
    "static asset cache policy failed"
  );
  writeObservation("static", asset, writeLine);

  const uploadUrl = discoverUrl(home.body, publicOrigin, "/uploads/");
  if (uploadUrl) {
    const upload = await request(uploadUrl, "HEAD", timeoutMs);
    requireStatus(upload, "upload");
    const immutable =
      /^\/uploads\/(?:public-design\/[a-f0-9]{64}\/[^/.]+|(?:[a-z0-9_-]+\/)*[a-f0-9]{64})\.[a-z0-9]+$/iu.test(
        uploadUrl.pathname
      );
    requireDirectives(
      upload.headers["cache-control"],
      immutable ? IMMUTABLE_CACHE : ["public", "max-age=0", "must-revalidate"],
      "upload cache policy failed"
    );
    writeObservation("upload", upload, writeLine);
  }

  const robots = await request(new URL("/robots.txt", publicOrigin), "GET", timeoutMs);
  requireStatus(robots, "robots.txt");
  requireDirectives(
    robots.headers["cache-control"],
    ["no-store"],
    "robots.txt cache policy failed"
  );
  requireNoindex(robots, "robots.txt");
  writeObservation("robots", robots, writeLine);

  const preview = await request(new URL("/admin-preview", publicOrigin), "GET", timeoutMs);
  requireDocumentPolicy(preview, "Admin Preview", adminOrigin.origin, { preview: true });
  writeObservation("preview", preview, writeLine);
  return { uploadChecked: Boolean(uploadUrl) };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectRun) {
  verifyPublicDelivery().catch(() => {
    process.stderr.write("public delivery verification: FAILED\n");
    process.exitCode = 1;
  });
}
